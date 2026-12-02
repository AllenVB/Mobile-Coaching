/**
 * The app talks to the same API as the website (Spring Boot, https://s2000coaching.me), so a member or the coach sees
 * the same plans, records and messages wherever they sign in. This file is plain TypeScript (no React Native), so it
 * can be tested in Node; `client.ts` wires it to the app's settings.
 */

export class ApiError extends Error {
  readonly status: number

  constructor(message: string, status: number) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

export interface ApiOptions {
  /** e.g. https://s2000coaching.me (no trailing slash). */
  baseUrl: string
  /** The store build's number, sent as X-Client-Version so the server can ask a too-old build to update (426). */
  clientVersion?: string | null
  fetchImpl?: typeof fetch
}

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'
  /** The session token; sent as a bearer token. */
  token?: string | null
  /** JSON, or a FormData for an upload (photos, voice messages), which the platform sends as multipart. */
  body?: unknown
}

export type ApiRequest = <T>(path: string, options?: RequestOptions) => Promise<T>

/** The server's error text ("E-posta adresi veya şifre hatalı."), or a plain fallback with the status. */
export function errorMessageOf(body: unknown, status: number): string {
  const messages = (body as { messages?: unknown } | null)?.messages
  if (Array.isArray(messages) && messages.length > 0) return messages.join(', ')
  if (status === 0) return 'Sunucuya ulaşılamadı. İnternet bağlantını kontrol et.'
  if (status === 426) return 'Uygulamanın yeni bir sürümü var. Lütfen mağazadan güncelle.'
  return `İstek başarısız oldu (${status})`
}

export function createApi({ baseUrl, clientVersion, fetchImpl = fetch }: ApiOptions): ApiRequest {
  return async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
    const headers: Record<string, string> = { Accept: 'application/json' }
    const isForm = typeof FormData !== 'undefined' && options.body instanceof FormData
    // A form sets its own Content-Type with the multipart boundary.
    if (options.body !== undefined && !isForm) headers['Content-Type'] = 'application/json'
    if (options.token) headers.Authorization = `Bearer ${options.token}`
    if (clientVersion) headers['X-Client-Version'] = clientVersion

    let response: Response
    try {
      response = await fetchImpl(`${baseUrl}${path}`, {
        method: options.method ?? 'GET',
        headers,
        body: options.body === undefined ? undefined : isForm ? (options.body as FormData) : JSON.stringify(options.body),
      })
    } catch {
      throw new ApiError(errorMessageOf(null, 0), 0)
    }
    if (!response.ok) {
      const body = await response.json().catch(() => null)
      throw new ApiError(errorMessageOf(body, response.status), response.status)
    }
    // 204: nothing there (e.g. no plan assigned yet).
    if (response.status === 204) return null as T
    const text = await response.text()
    return (text ? JSON.parse(text) : null) as T
  }
}
