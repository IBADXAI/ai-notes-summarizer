export type User = {
  id: number
  email: string
  name: string | null
}

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message)
  }
}

export async function api<T>(path: string, options: RequestInit = {}): Promise<T> {
  const response = await fetch('/api' + path, {
    ...options,
    credentials: 'same-origin',
    headers: options.body ? { 'Content-Type': 'application/json' } : {},
  })

  if (response.status === 204) return undefined as T
  const data = await response.json().catch(() => undefined)
  if (!response.ok || data === undefined) {
    throw new ApiError(
      data?.detail ?? 'Unable to reach the server. Please try again.',
      response.status,
    )
  }
  return data
}

export function errorMessage(error: unknown) {
  return error instanceof ApiError ? error.message : 'Connection failed. Please try again.'
}
