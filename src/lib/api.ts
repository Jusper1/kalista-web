import axios from 'axios'
import type { AxiosError, InternalAxiosRequestConfig } from 'axios'

export const api = axios.create({ baseURL: '/' })

const KEY = { access: 'kalista_access', refresh: 'kalista_refresh' }

export const tokens = {
  get access() {
    return localStorage.getItem(KEY.access)
  },
  get refresh() {
    return localStorage.getItem(KEY.refresh)
  },
  set(access: string, refresh: string) {
    localStorage.setItem(KEY.access, access)
    localStorage.setItem(KEY.refresh, refresh)
  },
  clear() {
    localStorage.removeItem(KEY.access)
    localStorage.removeItem(KEY.refresh)
  },
}

api.interceptors.request.use((cfg) => {
  if (tokens.access) cfg.headers.Authorization = `Bearer ${tokens.access}`
  return cfg
})

let refreshing: Promise<string> | null = null

async function doRefresh(): Promise<string> {
  const { data } = await axios.post('/auth/refresh', { refresh_token: tokens.refresh })
  const t = data.data
  tokens.set(t.access_token, t.refresh_token ?? tokens.refresh ?? '')
  return t.access_token as string
}

api.interceptors.response.use(
  (r) => r,
  async (err: AxiosError) => {
    const cfg = err.config as (InternalAxiosRequestConfig & { _retry?: boolean }) | undefined
    const isAuthCall = cfg?.url?.startsWith('/auth/')
    if (err.response?.status === 401 && cfg && !cfg._retry && !isAuthCall && tokens.refresh) {
      cfg._retry = true
      try {
        refreshing ??= doRefresh().finally(() => {
          refreshing = null
        })
        const access = await refreshing
        cfg.headers.Authorization = `Bearer ${access}`
        return api(cfg)
      } catch {
        tokens.clear()
        window.location.href = '/login'
      }
    }
    return Promise.reject(err)
  },
)

export interface Paged<T> {
  data: T[]
  meta?: { page: number; per_page: number; total: number }
}

type Params = Record<string, string | number | boolean | undefined | null>

function clean(params?: Params) {
  if (!params) return undefined
  return Object.fromEntries(Object.entries(params).filter(([, v]) => v !== '' && v != null))
}

/** GET yang mengembalikan isi `data`. */
export async function get<T>(url: string, params?: Params): Promise<T> {
  const r = await api.get(url, { params: clean(params) })
  return r.data.data as T
}

/** GET list; mendukung response array biasa maupun paginated. */
export async function getList<T>(url: string, params?: Params): Promise<Paged<T>> {
  const r = await api.get(url, { params: clean(params) })
  const body = r.data as { data: T[] | null; meta?: Paged<T>['meta'] }
  return { data: body.data ?? [], meta: body.meta }
}

export async function send<T = unknown>(
  method: 'post' | 'put' | 'delete',
  url: string,
  body?: unknown,
): Promise<T> {
  const r = await api.request({ method, url, data: body })
  return r.data.data as T
}

export async function upload<T = unknown>(url: string, field: string, file: File, method: 'post' | 'put' = 'post'): Promise<T> {
  const fd = new FormData()
  fd.append(field, file)
  const r = await api.request({ method, url, data: fd })
  return r.data.data as T
}

export async function fetchBlob(url: string): Promise<Blob> {
  const r = await api.get(url, { responseType: 'blob' })
  return r.data as Blob
}

/** Unduh file (butuh header Authorization, jadi tidak bisa memakai <a href> langsung). */
export async function download(url: string, fallbackName: string) {
  const r = await api.get(url, { responseType: 'blob' })
  const cd = (r.headers['content-disposition'] as string | undefined) ?? ''
  const m = /filename\*?=(?:UTF-8'')?"?([^";]+)"?/i.exec(cd)
  const name = m ? decodeURIComponent(m[1]) : fallbackName
  const href = URL.createObjectURL(r.data as Blob)
  const a = document.createElement('a')
  a.href = href
  a.download = name
  a.click()
  URL.revokeObjectURL(href)
}

export function errorMessage(e: unknown): string {
  const ae = e as AxiosError<{ error?: string }>
  return ae.response?.data?.error ?? 'Terjadi kesalahan, coba lagi'
}
