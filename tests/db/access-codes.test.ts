// @vitest-environment node
/**
 * ACCESS CODE TESTS (part of the login story)
 *
 * Signing up alone gives no role. A person becomes a driver only by typing a valid
 * access code. These tests prove the code check behaves, and cannot be abused.
 */
import { randomUUID } from 'node:crypto'
import { DENIED, TEST_ACCESS_CODE, TestDb } from './harness'

let db: TestDb

beforeAll(async () => {
  db = await TestDb.create()
  await db.ensureAccessCode(TEST_ACCESS_CODE)
})

afterAll(async () => {
  await db?.close()
})

/** A new code for every run, so the tests can be run again on a database that was used before. */
const freshCode = (label: string) => `${label}-${randomUUID()}`
const TWO_PEOPLE_CODE = freshCode('only-two-people')

const redeem = (userId: string, code: string | null) =>
  db.asUser(userId, (s) => s.value<{ ok: boolean; role?: string; reason?: string }>(`select public.redeem_access_code($1)`, [code]))

const rolesOf = async (userId: string) =>
  (await db.asUser(userId, (s) => s.query<{ role: string }>(`select role from public.user_roles order by role`))).map((r) => r.role)

const usesOf = async (code: string) =>
  Number(await db.admin.value(`select uses from public.access_codes where code_hash = private.hash_access_code($1)`, [code]))

describe('access codes', () => {
  it('gives a new account no role at all', async () => {
    const user = await db.createUser()
    expect(await rolesOf(user)).toEqual([])
  })

  it('refuses a wrong code and gives no role, without saying why', async () => {
    const user = await db.createUser()
    expect(await redeem(user, 'not-the-code')).toEqual({ ok: false })
    expect(await redeem(user, '')).toEqual({ ok: false })
    expect(await redeem(user, null)).toEqual({ ok: false })
    expect(await rolesOf(user)).toEqual([])
  })

  it('makes the person a driver when the code is right', async () => {
    const user = await db.createUser()
    const before = await usesOf(TEST_ACCESS_CODE)
    expect(await redeem(user, TEST_ACCESS_CODE)).toEqual({ ok: true, role: 'driver' })
    expect(await rolesOf(user)).toEqual(['driver'])
    expect(await usesOf(TEST_ACCESS_CODE)).toBe(before + 1)
  })

  it('does not mind capital letters or spaces around the code', async () => {
    const user = await db.createUser()
    expect(await redeem(user, `  ${TEST_ACCESS_CODE.toUpperCase()}  `)).toEqual({ ok: true, role: 'driver' })
  })

  it('treats the same person typing the same code again as a harmless success', async () => {
    const user = await db.createUser()
    await redeem(user, TEST_ACCESS_CODE)
    const uses = await usesOf(TEST_ACCESS_CODE)
    expect(await redeem(user, TEST_ACCESS_CODE)).toEqual({ ok: true, role: 'driver' })
    expect(await usesOf(TEST_ACCESS_CODE)).toBe(uses)
    expect(await rolesOf(user)).toEqual(['driver'])
  })

  it('stops working once a code has been used as many times as allowed', async () => {
    await db.ensureAccessCode(TWO_PEOPLE_CODE, 2)
    const [a, b, c] = [await db.createUser(), await db.createUser(), await db.createUser()]
    expect((await redeem(a, TWO_PEOPLE_CODE)).ok).toBe(true)
    expect((await redeem(b, TWO_PEOPLE_CODE)).ok).toBe(true)
    expect(await redeem(c, TWO_PEOPLE_CODE)).toEqual({ ok: false })
    expect(await rolesOf(c)).toEqual([])
    // The first two can still "re-enter" it.
    expect((await redeem(a, TWO_PEOPLE_CODE)).ok).toBe(true)
    expect(await usesOf(TWO_PEOPLE_CODE)).toBe(2)
  })

  it('refuses a code that has run out of time', async () => {
    const [expired, stillGood] = [freshCode('expired'), freshCode('still-good')]
    await db.ensureAccessCode(expired, 100, '2020-01-01T00:00:00Z')
    await db.ensureAccessCode(stillGood, 100, '2099-01-01T00:00:00Z')
    const user = await db.createUser()
    expect(await redeem(user, expired)).toEqual({ ok: false })
    expect(await rolesOf(user)).toEqual([])
    expect((await redeem(user, stillGood)).ok).toBe(true)
  })

  it('slows down guessing: after 5 wrong tries in an hour even the right code is refused', async () => {
    const user = await db.createUser()
    for (let i = 0; i < 5; i++) expect(await redeem(user, `guess-number-${i}`)).toEqual({ ok: false })
    expect(await redeem(user, TEST_ACCESS_CODE)).toEqual({ ok: false, reason: 'too_many_attempts' })
    expect(await rolesOf(user)).toEqual([])

    // Other people are not affected.
    const other = await db.createUser()
    expect((await redeem(other, TEST_ACCESS_CODE)).ok).toBe(true)

    // An hour later the person can try again.
    await db.admin.run(`update public.access_code_attempts set attempted_at = attempted_at - interval '61 minutes' where user_id = $1`, [user])
    expect(await redeem(user, TEST_ACCESS_CODE)).toEqual({ ok: true, role: 'driver' })
  })

  it('never stores the code itself, only a scrambled copy', async () => {
    const rows = await db.admin.query(`select * from public.access_codes`)
    const text = JSON.stringify(rows)
    expect(text).not.toContain(TEST_ACCESS_CODE)
    expect(text).not.toContain(TWO_PEOPLE_CODE)
    expect(text).not.toContain('only-two-people')
    for (const row of rows) expect(String(row.code_hash)).toMatch(/^[0-9a-f]{64}$/)
  })

  it('cannot be used by someone who is not signed in', async () => {
    await expect(db.asAnon((s) => s.query(`select public.redeem_access_code($1)`, [TEST_ACCESS_CODE]))).rejects.toThrow(DENIED)
  })

  it('only our own server can create codes', async () => {
    const user = await db.createDriver()
    const create = `select public.admin_upsert_access_code('my-own-code-123', 'driver', 'sneaky', 100, null)`
    await expect(db.asUser(user, (s) => s.query(create))).rejects.toThrow(DENIED)
    await expect(db.asAnon((s) => s.query(create))).rejects.toThrow(DENIED)
    await expect(db.asUser(user, (s) => s.query(`select * from public.access_codes`))).rejects.toThrow(DENIED)
    await expect(db.asUser(user, (s) => s.query(`select * from public.access_code_redemptions`))).rejects.toThrow(DENIED)
    await expect(db.asUser(user, (s) => s.query(`select * from public.access_code_attempts`))).rejects.toThrow(DENIED)
  })

  it('refuses codes that are too short to be safe, and updates a code that already exists', async () => {
    await expect(db.asService((s) => s.query(`select public.admin_upsert_access_code('short', 'driver', '', 5, null)`))).rejects.toThrow(/at least 8/)
    await expect(db.asService((s) => s.query(`select public.admin_upsert_access_code('long-enough-code', 'boss', '', 5, null)`))).rejects.toThrow(/check constraint/i)
    const changeable = freshCode('changeable')
    await db.ensureAccessCode(changeable, 1)
    await db.ensureAccessCode(changeable, 7)
    const rows = await db.admin.query<{ max_uses: number }>(
      `select max_uses from public.access_codes where code_hash = private.hash_access_code($1)`,
      [changeable],
    )
    expect(rows).toEqual([{ max_uses: 7 }])
  })
})
