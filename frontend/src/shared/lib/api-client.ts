import type { ProblemDetail } from '@/shared/types/api'

const BASE_URL = '/api'

/** RFC 7807 error type -> Korean user-facing message */
const ERROR_MESSAGES: Record<string, string> = {
  '/errors/inactive-client': 'INACTIVE 고객에는 업무를 생성할 수 없습니다',
  '/errors/optimistic-lock-conflict': '다른 사용자가 수정했습니다. 새로고침 후 다시 시도하세요',
  '/errors/not-found': '해당 항목을 찾을 수 없습니다',
  '/errors/validation': '입력값이 올바르지 않습니다',
  '/errors/vip-assignee-required': 'VIP 고객은 담당자 지정이 필수입니다',
  '/errors/business-rule-violation': '비즈니스 규칙 위반입니다',
  '/errors/invalid-biz-no': '사업자등록번호가 올바르지 않습니다',
  '/errors/export-limit-exceeded': '내보내기 건수 제한을 초과했습니다',
  '/errors/internal': '서버 내부 오류가 발생했습니다',
}

/** Get a Korean message for an RFC 7807 problem, falling back to detail or generic message */
export function getKoreanErrorMessage(problem: ProblemDetail | null): string {
  if (!problem) return '알 수 없는 오류가 발생했습니다'
  return ERROR_MESSAGES[problem.type] ?? problem.detail ?? '알 수 없는 오류가 발생했습니다'
}

/** ETag cache: URL -> ETag string */
const etagCache = new Map<string, string>()

/** In-flight GET request deduplication: URL -> Promise */
const inflightGets = new Map<string, Promise<unknown>>()

export class ApiError extends Error {
  constructor(
    public status: number,
    public problem: ProblemDetail | null,
  ) {
    super(problem?.detail ?? `HTTP ${status}`)
    this.name = 'ApiError'
  }
}

async function handleResponse<T>(response: Response, url: string): Promise<T> {
  const etag = response.headers.get('ETag')
  if (etag) {
    etagCache.set(url, etag)
  }

  if (!response.ok) {
    let problem: ProblemDetail | null = null
    try {
      problem = await response.json() as ProblemDetail
    } catch {
      // non-JSON error
    }
    throw new ApiError(response.status, problem)
  }

  if (response.status === 204) return undefined as T
  return response.json() as Promise<T>
}

function buildHeaders(options?: RequestInit): Headers {
  const headers = new Headers(options?.headers)
  if (!headers.has('Content-Type') && options?.body) {
    headers.set('Content-Type', 'application/json')
  }
  return headers
}

export const api = {
  /**
   * GET with request deduplication: concurrent GET calls to the same URL
   * share one in-flight request, preventing duplicate network traffic.
   */
  async get<T>(path: string, signal?: AbortSignal): Promise<T> {
    const url = `${BASE_URL}${path}`

    // If there's already an in-flight GET for this URL, return the same promise
    const existing = inflightGets.get(url)
    if (existing && !signal) {
      return existing as Promise<T>
    }

    const promise = fetch(url, { signal })
      .then((response) => handleResponse<T>(response, url))
      .finally(() => {
        inflightGets.delete(url)
      })

    // Only deduplicate non-abortable requests (abortable ones are intentionally separate)
    if (!signal) {
      inflightGets.set(url, promise)
    }

    return promise
  },

  async post<T>(path: string, body?: unknown, signal?: AbortSignal): Promise<T> {
    const url = `${BASE_URL}${path}`
    const response = await fetch(url, {
      method: 'POST',
      headers: buildHeaders({ body: body ? JSON.stringify(body) : undefined }),
      body: body ? JSON.stringify(body) : undefined,
      signal,
    })
    return handleResponse<T>(response, url)
  },

  async patch<T>(path: string, body: unknown, signal?: AbortSignal): Promise<T> {
    const url = `${BASE_URL}${path}`
    const headers = buildHeaders({ body: JSON.stringify(body) })

    // Attach ETag for optimistic locking
    const etag = etagCache.get(url)
    if (etag) {
      headers.set('If-Match', etag)
    }

    const response = await fetch(url, {
      method: 'PATCH',
      headers,
      body: JSON.stringify(body),
      signal,
    })
    return handleResponse<T>(response, url)
  },

  async delete<T>(path: string, signal?: AbortSignal): Promise<T> {
    const url = `${BASE_URL}${path}`
    const response = await fetch(url, { method: 'DELETE', signal })
    return handleResponse<T>(response, url)
  },

  /** Stream NDJSON from index endpoint */
  async streamNdjson<T>(
    path: string,
    onBatch: (items: T[]) => void,
    signal: AbortSignal,
    batchSize = 2000,
  ): Promise<void> {
    const url = `${BASE_URL}${path}`
    const response = await fetch(url, { signal })

    if (!response.ok || !response.body) {
      throw new ApiError(response.status, null)
    }

    const reader = response.body.getReader()
    const decoder = new TextDecoder()
    let buffer = ''
    let batch: T[] = []

    while (true) {
      const { done, value } = await reader.read()
      if (done) break

      buffer += decoder.decode(value, { stream: true })
      const lines = buffer.split('\n')
      buffer = lines.pop()!

      for (const line of lines) {
        if (line.trim()) {
          batch.push(JSON.parse(line) as T)
        }
      }

      if (batch.length >= batchSize) {
        onBatch(batch)
        batch = []
        // Yield to main thread between batches so UI stays responsive
        await new Promise((r) => setTimeout(r, 0))
      }
    }

    if (batch.length > 0) {
      onBatch(batch)
    }
  },

  getEtag(path: string): string | undefined {
    return etagCache.get(`${BASE_URL}${path}`)
  },

  setEtag(path: string, etag: string): void {
    etagCache.set(`${BASE_URL}${path}`, etag)
  },
}
