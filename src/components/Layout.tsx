import { useState } from 'react'
import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { useAuth } from '@/auth/AuthContext'
import type { Akses } from '@/auth/AuthContext'
import { MENU_PATH } from './menu'
import NotificationBell from './NotificationBell'
import { Avatar } from './ui'

export default function Layout() {
  const { me, logout } = useAuth()
  const nav = useNavigate()
  const [collapsed, setCollapsed] = useState(false)

  const visible = (me?.akses ?? []).filter((a) => a.lihat && MENU_PATH[a.kode_menu])
  const groups: { grup: string; items: Akses[] }[] = []
  for (const a of visible) {
    const g = groups.find((x) => x.grup === a.grup)
    if (g) g.items.push(a)
    else groups.push({ grup: a.grup, items: [a] })
  }

  return (
    <div className="flex min-h-screen">
      <aside className={`${collapsed ? 'w-16' : 'w-60'} shrink-0 bg-brand-dark text-white transition-all`}>
        <div className="flex items-center justify-between px-4 py-4">
          {!collapsed && <span className="text-xl font-bold tracking-tight">Kalista</span>}
          <button onClick={() => setCollapsed((v) => !v)} className="rounded p-1 text-white/70 hover:bg-white/10" aria-label="Ciutkan sidebar">
            ☰
          </button>
        </div>
        <nav className="space-y-4 px-2 pb-6">
          {groups.map((g) => (
            <div key={g.grup}>
              {!collapsed && <div className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-white/50">{g.grup}</div>}
              {g.items.map((a) => (
                <NavLink
                  key={a.kode_menu}
                  to={MENU_PATH[a.kode_menu]!}
                  title={a.nama_menu}
                  className={({ isActive }) =>
                    `block rounded-lg px-3 py-2 text-sm ${isActive ? 'bg-white/15 font-medium' : 'text-white/80 hover:bg-white/10'}`
                  }
                >
                  {collapsed ? a.nama_menu.slice(0, 2) : a.nama_menu}
                </NavLink>
              ))}
            </div>
          ))}
        </nav>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center justify-end gap-3 border-b bg-white px-6 py-2">
          <NotificationBell />
          <button onClick={() => nav('/profil')} className="flex items-center gap-2 rounded-full px-2 py-1 hover:bg-slate-100">
            <Avatar nama={me?.name ?? '?'} />
            <span className="hidden text-sm sm:block">{me?.name}</span>
          </button>
          <button
            onClick={async () => {
              await logout()
              nav('/login', { replace: true })
            }}
            className="text-sm text-slate-500 hover:text-slate-800"
          >
            Keluar
          </button>
        </header>
        <main className="min-w-0 flex-1 p-6">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
