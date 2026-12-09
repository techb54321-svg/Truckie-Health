/**
 * Reads the map files that ship with the app (public/map). They are part of the app itself,
 * so they are stored on the phone with it and open with no signal. Nothing is fetched from
 * any other service.
 */
import { useEffect, useState } from 'react'
import type { BaseMapFile, CreditsFile, LapFile, StopsFile } from '../domain/map-files.ts'

const loading = new Map<string, Promise<unknown>>()

function load<T>(name: string): Promise<T> {
  let request = loading.get(name)
  if (!request) {
    request = fetch(`${import.meta.env.BASE_URL}map/${name}.json`).then((response) => {
      if (!response.ok) throw new Error(`Could not read the map file "${name}": HTTP ${response.status}`)
      return response.json() as Promise<unknown>
    })
    // A failed read is forgotten, so the next try starts again.
    request.catch(() => loading.delete(name))
    loading.set(name, request)
  }
  return request as Promise<T>
}

export const loadBaseMap = () => load<BaseMapFile>('base')
export const loadStops = () => load<StopsFile>('stops')
export const loadLap = () => load<LapFile>('lap')
export const loadCredits = () => load<CreditsFile>('credits')

export interface Loaded<T> {
  data: T | null
  failed: boolean
  /** Try again after a failure. */
  retry: () => void
}

/** Reads one of the map files for a screen. Pass one of the load functions above. */
export function useMapFile<T>(loader: () => Promise<T>): Loaded<T> {
  const [data, setData] = useState<T | null>(null)
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    let cancelled = false
    loader().then(
      (file) => {
        if (!cancelled) setData(file)
      },
      () => {
        if (!cancelled) setFailed(true)
      },
    )
    return () => {
      cancelled = true
    }
  }, [loader, attempt])
  return {
    data,
    failed,
    retry: () => {
      setFailed(false)
      setAttempt((n) => n + 1)
    },
  }
}
