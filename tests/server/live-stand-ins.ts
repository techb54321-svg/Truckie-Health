/**
 * Test helpers for running the AI coach's server function for real.
 *
 * The function (supabase/functions/ai-coach/index.ts) is started on Deno, the same kind of
 * program Supabase runs it on. Around it stand two pretend services on this machine:
 *
 *   a stand-in Supabase address   real web requests in, the real migrations and row locks underneath
 *                                 (it passes each request to tests/db/rest-shim.ts)
 *   a pretend AI service          records exactly what arrives over the wire, and answers
 *                                 whatever the test tells it to
 *
 * Nothing here talks to the internet, and no real key is used.
 */
import { spawn, type ChildProcess } from 'node:child_process'
import { existsSync } from 'node:fs'
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http'
import type { AddressInfo } from 'node:net'
import { fileURLToPath } from 'node:url'
import type { TestDb } from '../db/harness'
import { RestShim } from '../db/rest-shim'

/** Made-up keys. They only mean something to the stand-ins in this file. */
export const PUBLIC_KEY = 'stand-in-public-key'
export const SERVER_KEY = 'stand-in-server-key'
export const AI_KEY = 'stand-in-ai-key'
/** A made-up sign-in for a person: the stand-in address reads the account id straight out of it. */
export const signInFor = (userId: string) => `signed-in.${userId}`

const FUNCTION_DIR = fileURLToPath(new URL('../../supabase/functions/ai-coach/', import.meta.url))
const DENO = fileURLToPath(new URL(`../../node_modules/.bin/deno${process.platform === 'win32' ? '.cmd' : ''}`, import.meta.url))

function listen(server: Server): Promise<number> {
  return new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve((server.address() as AddressInfo).port)))
}

function readBody(req: IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = []
    req.on('data', (chunk: Buffer) => chunks.push(chunk))
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')))
    req.on('error', reject)
  })
}

function sendJson(res: ServerResponse, status: number, body: unknown, headers: Record<string, string> = {}) {
  res.writeHead(status, { 'Content-Type': 'application/json', ...headers })
  res.end(body === undefined ? '' : JSON.stringify(body))
}

// ---- The pretend AI service ---------------------------------------------------------------

export interface AiCall {
  method: string
  path: string
  headers: Record<string, string>
  body: Record<string, unknown>
}

export interface PretendAiService {
  url: string
  /** Every request that arrived, exactly as it came over the wire. */
  calls: AiCall[]
  /** What to answer next: some text, or a full answer, or a web status code for "something broke". */
  answerWith(next: string | { status: number } | { stop_reason: string; content: unknown[] }): void
  close(): Promise<void>
}

export async function startPretendAi(): Promise<PretendAiService> {
  let next: Parameters<PretendAiService['answerWith']>[0] = 'A short walk at your next stop will help.'
  const calls: AiCall[] = []
  const server = createServer((req, res) => {
    void (async () => {
      const text = await readBody(req)
      const headers = Object.fromEntries(Object.entries(req.headers).map(([k, v]) => [k, Array.isArray(v) ? v.join(', ') : (v ?? '')]))
      const body = text ? (JSON.parse(text) as Record<string, unknown>) : {}
      calls.push({ method: req.method ?? '', path: req.url ?? '', headers, body })
      if (typeof next === 'object' && 'status' in next) {
        return sendJson(res, next.status, { type: 'error', error: { type: 'api_error', message: 'pretend failure' } })
      }
      const answer = typeof next === 'string' ? { stop_reason: 'end_turn', content: [{ type: 'text', text: next }] } : next
      sendJson(res, 200, {
        id: 'msg_pretend',
        type: 'message',
        role: 'assistant',
        model: body.model,
        stop_sequence: null,
        usage: { input_tokens: 1, output_tokens: 1 },
        ...answer,
      })
    })()
  })
  const port = await listen(server)
  return {
    url: `http://127.0.0.1:${port}`,
    calls,
    answerWith: (value) => {
      next = value
    },
    close: () => new Promise((resolve) => server.close(() => resolve())),
  }
}

// ---- The stand-in Supabase address --------------------------------------------------------

export interface StandInSupabase {
  url: string
  /** Where calls to /functions/v1/ai-coach are passed on to (the function started on Deno). */
  functionUrl: string | null
  /** For each call to the function: which region the caller asked for, in the header and in the address. */
  functionCalls: Array<{ regionHeader: string | null; regionInAddress: string | null }>
  close(): Promise<void>
}

/** Who a request is from, read the way Supabase does: from the "Authorization" header. */
function connectionFor(db: TestDb, req: IncomingMessage): RestShim {
  const bearer = /^Bearer\s+(\S+)$/i.exec(req.headers.authorization ?? '')?.[1] ?? ''
  if (bearer === SERVER_KEY) return new RestShim(db, { server: true })
  const shim = new RestShim(db)
  const person = /^signed-in\.([0-9a-f-]{36})$/.exec(bearer)?.[1]
  if (person) shim.signInAs(person)
  return shim
}

/**
 * Handles the few database requests the server function makes, in the form its code library sends them:
 *   POST /rest/v1/rpc/<function>                      run a database function
 *   GET  /rest/v1/<table>?select=…&col=eq.x&order=…   read rows
 *   POST /rest/v1/<table>?select=…                    add rows and hand them back
 * Anything else stops the test, so the function cannot quietly start doing something untested.
 */
export async function startStandInSupabase(db: TestDb): Promise<StandInSupabase> {
  const state: StandInSupabase = { url: '', functionUrl: null, functionCalls: [], close: async () => {} }
  const server = createServer((req, res) => {
    void (async () => {
      try {
        const url = new URL(req.url ?? '/', 'http://stand-in')
        const text = await readBody(req)

        // The phone calls the function through the Supabase address. Pass it on, headers and all.
        if (url.pathname === '/functions/v1/ai-coach') {
          if (!state.functionUrl) return sendJson(res, 503, { message: 'function not started' })
          if (req.method === 'POST') state.functionCalls.push({ regionHeader: (req.headers['x-region'] as string | undefined) ?? null, regionInAddress: url.searchParams.get('forceFunctionRegion') })
          const headers = new Headers()
          for (const [key, value] of Object.entries(req.headers)) if (typeof value === 'string' && !['host', 'connection', 'content-length'].includes(key)) headers.set(key, value)
          const answer = await fetch(state.functionUrl + url.search, { method: req.method, headers, body: ['GET', 'HEAD'].includes(req.method ?? '') ? undefined : text })
          res.writeHead(answer.status, Object.fromEntries(answer.headers.entries()))
          return res.end(Buffer.from(await answer.arrayBuffer()))
        }

        if (req.headers.apikey !== PUBLIC_KEY && req.headers.apikey !== SERVER_KEY) return sendJson(res, 401, { message: 'No API key found in request' })
        const client = connectionFor(db, req).client
        const rest = /^\/rest\/v1\/(rpc\/)?([a-z_][a-z0-9_]*)$/.exec(url.pathname)
        if (!rest) throw new Error(`The stand-in does not know the address ${url.pathname}`)
        const [, isRpc, name] = rest

        if (isRpc && req.method === 'POST') {
          const { data, error, status } = await client.rpc(name!, text ? (JSON.parse(text) as Record<string, unknown>) : {})
          return sendJson(res, status, error ?? data)
        }

        const select = url.searchParams.get('select') ?? ''
        if (!isRpc && req.method === 'GET') {
          let query = client.from(name!).select(select)
          for (const [key, value] of url.searchParams) {
            if (key === 'select') continue
            else if (key === 'order') {
              const [column, direction] = value.split('.')
              query = query.order(column!, { ascending: direction !== 'desc' })
            } else if (key === 'limit') query = query.limit(Number(value))
            else if (value.startsWith('eq.')) query = query.eq(key, value.slice(3))
            else throw new Error(`The stand-in does not know the filter ${key}=${value}`)
          }
          const { data, error, status } = await query
          return sendJson(res, status, error ?? data)
        }

        if (!isRpc && req.method === 'POST' && (req.headers.prefer ?? '').includes('return=representation')) {
          const { data, error, status } = await client.from(name!).insert(JSON.parse(text) as Record<string, unknown>[]).select(select)
          return sendJson(res, status, error ?? data)
        }
        throw new Error(`The stand-in does not know the request ${req.method} ${url.pathname}`)
      } catch (err) {
        sendJson(res, 500, { message: String(err) })
      }
    })()
  })
  const port = await listen(server)
  state.url = `http://127.0.0.1:${port}`
  state.close = () => new Promise((resolve) => server.close(() => resolve()))
  return state
}

// ---- The function itself, running on Deno -------------------------------------------------

export interface RunningFunction {
  url: string
  /** What the function wrote to its log (it should never hold anything a driver typed). */
  log(): string
  /** Waits until the log holds this text (log lines arrive a moment after the answer does), then returns the log. */
  logWith(text: string): Promise<string>
  stop(): Promise<void>
}

export const DENO_AVAILABLE = existsSync(DENO)

/** Starts the real function with the given settings (as Supabase would hand them over) and waits until it answers. */
export async function startFunction(settings: Record<string, string>): Promise<RunningFunction> {
  const picker = createServer()
  const port = await listen(picker)
  await new Promise((resolve) => picker.close(resolve))

  // Only what Deno itself needs from this machine is passed on. The function's own settings are given explicitly.
  const passOn = ['PATH', 'HOME', 'TMPDIR', 'DENO_DIR', 'DENO_CERT', 'HTTPS_PROXY', 'https_proxy', 'NO_PROXY', 'no_proxy', 'SSL_CERT_FILE', 'SystemRoot', 'APPDATA', 'LOCALAPPDATA', 'USERPROFILE']
  const env = Object.fromEntries(passOn.filter((key) => process.env[key] !== undefined).map((key) => [key, process.env[key]!]))
  let output = ''
  const child: ChildProcess = spawn(DENO, ['serve', '--no-lock', '--host', '127.0.0.1', '--port', String(port), '--allow-env', '--allow-net=127.0.0.1', 'index.ts'], {
    cwd: FUNCTION_DIR,
    env: { ...env, DENO_NO_UPDATE_CHECK: '1', NO_COLOR: '1', ...settings },
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  child.stdout?.on('data', (chunk: Buffer) => (output += chunk.toString()))
  child.stderr?.on('data', (chunk: Buffer) => (output += chunk.toString()))
  let exited = false
  child.on('exit', () => (exited = true))

  const url = `http://127.0.0.1:${port}`
  const stop = () =>
    new Promise<void>((resolve) => {
      if (exited) return resolve()
      child.on('exit', () => resolve())
      child.kill('SIGKILL')
    })

  // The first start downloads the function's two code libraries, so allow it some time.
  const deadline = Date.now() + 240_000
  for (;;) {
    if (exited) throw new Error(`The function stopped while starting:\n${output}`)
    try {
      const answer = await fetch(url, { method: 'OPTIONS' })
      await answer.arrayBuffer()
      break
    } catch {
      if (Date.now() > deadline) {
        await stop()
        throw new Error(`The function did not start in time:\n${output}`)
      }
      await new Promise((resolve) => setTimeout(resolve, 250))
    }
  }
  const logWith = async (text: string) => {
    const until = Date.now() + 10_000
    while (!output.includes(text) && Date.now() < until) await new Promise((resolve) => setTimeout(resolve, 50))
    return output
  }
  return { url, log: () => output, logWith, stop }
}
