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

export async function request(path: string, options: RequestInit = {}): Promise<Response> {
  const headers = new Headers(options.headers)
  // The browser supplies the multipart boundary for FormData uploads.
  if (typeof options.body === 'string' && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json')
  }
  const response = await fetch('/api' + path, {
    ...options,
    credentials: 'same-origin',
    redirect: 'error',
    headers,
  })

  if (!response.ok) {
    const data = await response.json().catch(() => undefined)
    throw new ApiError(
      data?.detail ?? 'Unable to reach the server. Please try again.',
      response.status,
    )
  }
  return response
}

export async function api<T>(path: string, options: RequestInit = {}): Promise<T> {
  const response = await request(path, options)
  if (response.status === 204) return undefined as T
  return response.json()
}

export function errorMessage(error: unknown) {
  return error instanceof ApiError ? error.message : 'Connection failed. Please try again.'
}
