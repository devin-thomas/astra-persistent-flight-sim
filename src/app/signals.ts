import { type Signal } from '../engine/signals.ts'
const flag = 'astra.privateCounts'
export function preference() {
  try {
    return (
      localStorage.getItem(flag) !== 'off' &&
      navigator.doNotTrack !== '1' &&
      !('globalPrivacyControl' in navigator && navigator.globalPrivacyControl)
    )
  } catch {
    return false
  }
}
export function setPreference(allowed: boolean) {
  try {
    localStorage.setItem(flag, allowed ? 'on' : 'off')
  } catch {
    /* No persistent storage. */
  }
}
export function classification() {
  const requested = new URLSearchParams(location.search).get('traffic')
  if (navigator.webdriver || requested === 'test') return 'test'
  try {
    if (requested === 'owner') localStorage.setItem('astra.owner', '1')
    return localStorage.getItem('astra.owner') === '1' ? 'owner' : 'unknown'
  } catch {
    return 'unknown'
  }
}
export class Signals {
  #facts: Signal[] = []
  #timer = 0
  constructor() {
    window.addEventListener('pagehide', () => this.flush())
    window.addEventListener('error', () => this.push({ kind: 'error', value: 'script' }))
  }
  push(fact: Signal) {
    if (!preference()) return
    this.#facts.push(fact)
    if (this.#facts.length >= 32) this.flush()
    else if (!this.#timer) this.#timer = window.setTimeout(() => this.flush(), 1500)
  }
  flush() {
    clearTimeout(this.#timer)
    this.#timer = 0
    const facts = this.#facts.splice(0)
    if (!facts.length || !preference() || !crypto.randomUUID) return
    const body = JSON.stringify({ v: 1, event: crypto.randomUUID(), traffic: classification(), facts })
    // No identity, locations, input history, timing, hardware model or exception text.
    void fetch('/api/flight?op=signals', {
      method: 'POST',
      keepalive: true,
      credentials: 'same-origin',
      mode: 'same-origin',
      redirect: 'error',
      headers: { 'Content-Type': 'application/json' },
      body,
    }).catch(() => {})
  }
}
