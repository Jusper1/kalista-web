import { createContext, useContext, useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { api, tokens } from '@/lib/api'

export type Aksi = 'lihat' | 'buat' | 'ubah' | 'hapus'

export interface Akses {
  kode_menu: string
  nama_menu: string
  grup: string
  lihat: boolean
  buat: boolean
  ubah: boolean
  hapus: boolean
}

export interface Me {
  id: number
  name: string
  email: string
  role_id: number | null
  nama_role: string | null
  jabatan: string | null
  tim_id: number | null
  nama_tim: string | null
  akses: Akses[]
}

interface Ctx {
  me: Me | null
  loading: boolean
  login: (email: string, password: string, remember: boolean) => Promise<void>
  logout: () => Promise<void>
  reload: () => Promise<void>
  can: (menu: string, aksi?: Aksi) => boolean
}

const AuthCtx = createContext<Ctx | null>(null)

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth(): Ctx {
  const v = useContext(AuthCtx)
  if (!v) throw new Error('useAuth harus di dalam AuthProvider')
  return v
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [me, setMe] = useState<Me | null>(null)
  const [loading, setLoading] = useState(!!tokens.access)

  const reload = async () => {
    const { data } = await api.get('/api/me')
    setMe(data.data)
  }

  useEffect(() => {
    if (!tokens.access) return
    reload()
      .catch(() => tokens.clear())
      .finally(() => setLoading(false))
  }, [])

  const login: Ctx['login'] = async (email, password, remember) => {
    const { data } = await api.post('/auth/login', { email, password, remember })
    tokens.set(data.data.access_token, data.data.refresh_token)
    await reload()
  }

  const logout = async () => {
    try {
      await api.post('/auth/logout', { refresh_token: tokens.refresh })
    } catch {
      /* abaikan: token dibuang di sisi klien tetap */
    }
    tokens.clear()
    setMe(null)
  }

  const can: Ctx['can'] = (menu, aksi = 'lihat') =>
    !!me?.akses.find((a) => a.kode_menu === menu)?.[aksi]

  return (
    <AuthCtx.Provider value={{ me, loading, login, logout, reload, can }}>
      {children}
    </AuthCtx.Provider>
  )
}
