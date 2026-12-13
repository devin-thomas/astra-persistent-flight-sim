export class ApiError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}
export async function rpc(op: string, body?: unknown, signal?: AbortSignal) {
  const res = await fetch('/api/flight?op=' + op, {
    ...(body !== undefined
      ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }
      : {}),
    mode: 'same-origin',
    credentials: 'same-origin',
    cache: 'no-store',
    redirect: 'error',
    signal: signal ?? AbortSignal.timeout(12000),
  })
  const data: unknown = await res.json().catch(() => null)
  if (!res.ok || !data)
    throw new ApiError(
      res.status,
      (data as { error?: string } | null)?.error ?? 'Flight service unavailable.',
    )
  return data
}
