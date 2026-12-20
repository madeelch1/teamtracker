'use client'
import { useEffect, useState } from 'react'

export type Result = { status: number; body: any }

/** Sends a change to our API. */
export async function call(method: string, path: string, body?: object): Promise<Result> {
  try {
    const res = await fetch(`/api/${path}`, {
      method, headers: { 'Content-Type': 'application/json' }, body: body && JSON.stringify(body),
    })
    return { status: res.status, body: await res.json().catch(() => ({ error: 'The server had a problem. Try again.' })) }
  } catch {
    return { status: 0, body: { error: 'No internet. Try again.' } }
  }
}

export class HttpError extends Error {
  status: number
  constructor(status: number) {
    super(String(status))
    this.status = status
  }
}
export async function load<T>(url: string, signal?: AbortSignal): Promise<T> {
  const res = await fetch(url, { signal })
  if (!res.ok) throw new HttpError(res.status)
  return res.json()
}

const REFRESH_MS = 15_000
/** Runs now and again every so often, but not while the page is hidden. The result is null when it worked. */
export function useRefresh(task: (signal: AbortSignal) => Promise<void>, onResult: (problem: unknown) => void, every = REFRESH_MS) {
  useEffect(() => {
    const stop = new AbortController()
    const run = () => {
      if (document.hidden) return
      task(stop.signal).then(() => onResult(null), (e) => { if (!stop.signal.aborted) onResult(e) })
    }
    run()
    const timer = setInterval(run, every)
    document.addEventListener('visibilitychange', run)
    return () => {
      stop.abort()
      clearInterval(timer)
      document.removeEventListener('visibilitychange', run)
    }
  }, [task, onResult, every])
}

/** The viewer's time zone, ready for a URL. */
export const ZONE = encodeURIComponent(Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC')

/** The time now, kept up to date. 0 until the page is running in a browser. */
export function useNow(every = 1000) {
  const [now, setNow] = useState(0)
  useEffect(() => {
    const tick = () => setNow(Date.now())
    tick()
    const timer = setInterval(tick, every)
    return () => clearInterval(timer)
  }, [every])
  return now
}

export const copy = (text: string) => navigator.clipboard.writeText(text).then(() => true, () => false)
