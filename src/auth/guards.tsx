import { Navigate, Outlet } from 'react-router-dom'
import { useAuth } from './AuthContext'

export function RequireAuth() {
  const { me, loading } = useAuth()
  if (loading) return <div className="p-8 text-slate-500">Memuat…</div>
  return me ? <Outlet /> : <Navigate to="/login" replace />
}

export function RequireMenu({ menu }: { menu: string }) {
  const { can } = useAuth()
  return can(menu) ? (
    <Outlet />
  ) : (
    <div className="p-8 text-slate-600">Anda tidak punya akses ke halaman ini.</div>
  )
}
