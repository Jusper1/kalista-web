import { useState } from 'react'
import type { FormEvent } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '@/auth/AuthContext'
import type { Akses } from '@/auth/AuthContext'
import { MENU_ICON, MENU_PATH } from './menu'
import NotificationBell from './NotificationBell'
import UserMenu from './UserMenu'
import { Icon } from './icons'
import logo from '@/assets/logo-kalista.png'
import { SearchInput } from './ui'

const JUDUL_EKSTRA: Record<string, string> = { '/notifikasi': 'Notifikasi' }

export default function Layout() {
  const { me, can } = useAuth()
  const nav = useNavigate()
  const { pathname } = useLocation()
  const [collapsed, setCollapsed] = useState(false)
  const [cari, setCari] = useState('')

  const visible = (me?.akses ?? []).filter((a) => a.lihat && MENU_PATH[a.kode_menu])
  const groups: { grup: string; items: Akses[] }[] = []
  for (const a of visible) {
    const g = groups.find((x) => x.grup === a.grup)
    if (g) g.items.push(a)
    else groups.push({ grup: a.grup, items: [a] })
  }

  // Judul di top bar = menu dengan path terpanjang yang cocok dengan URL saat ini.
  const aktif = [...visible]
    .sort((a, b) => MENU_PATH[b.kode_menu]!.length - MENU_PATH[a.kode_menu]!.length)
    .find((a) => pathname === MENU_PATH[a.kode_menu] || pathname.startsWith(MENU_PATH[a.kode_menu]! + '/'))
  const judul = aktif?.nama_menu ?? JUDUL_EKSTRA[pathname] ?? 'Kalista'

  const submitCari = (e: FormEvent) => {
    e.preventDefault()
    const q = cari.trim()
    if (q && can('tugas_saya', 'lihat')) nav(`/tugas?q=${encodeURIComponent(q)}`)
  }

  return (
    <div className="flex min-h-screen">
      <aside
        className={`${collapsed ? 'w-[72px]' : 'w-60'} sticky top-0 h-screen shrink-0 overflow-y-auto bg-brand-dark text-white transition-all kal-scroll`}
      >
        <div className={`flex items-center py-5 ${collapsed ? 'justify-center px-2' : 'justify-between px-5'}`}>
          {!collapsed && <img src={logo} alt="Kalista" className="h-9 w-auto select-none" draggable={false} />}
          <button
            onClick={() => setCollapsed((v) => !v)}
            className="rounded-md p-1.5 text-white/70 hover:bg-white/10 hover:text-white"
            aria-label={collapsed ? 'Perluas sidebar' : 'Ciutkan sidebar'}
          >
            <Icon name="panelLeft" size={20} className={collapsed ? 'rotate-180' : ''} />
          </button>
        </div>
        <nav className="space-y-5 px-3 pb-8">
          {groups.map((g) => (
            <div key={g.grup}>
              {!collapsed && <div className="px-3 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-white/45">{g.grup}</div>}
              <div className="space-y-0.5">
                {g.items.map((a) => (
                  <NavLink
                    key={a.kode_menu}
                    to={MENU_PATH[a.kode_menu]!}
                    title={a.nama_menu}
                    className={({ isActive }) =>
                      `flex items-center gap-3 rounded-lg px-3 py-2 text-[13.5px] transition ${collapsed ? 'justify-center' : ''} ${
                        isActive ? 'bg-white/12 font-semibold text-white' : 'text-white/75 hover:bg-white/8 hover:text-white'
                      }`
                    }
                  >
                    <Icon name={MENU_ICON[a.kode_menu] ?? 'grid'} size={18} />
                    {!collapsed && <span className="truncate">{a.nama_menu}</span>}
                  </NavLink>
                ))}
              </div>
            </div>
          ))}
        </nav>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center gap-4 bg-white px-6 shadow-[0_1px_0_0_rgb(226_232_240)]">
          <h2 className="truncate text-[15px] font-semibold text-slate-800">{judul}</h2>
          <div className="ml-auto flex items-center gap-4">
            <form onSubmit={submitCari} className="hidden w-64 sm:block lg:w-72" role="search">
              <SearchInput value={cari} onChange={(e) => setCari(e.target.value)} placeholder="Cari di sini..." className="[&_input]:!rounded-full [&_input]:!py-2" aria-label="Cari" />
            </form>
            <NotificationBell />
            <UserMenu />
          </div>
        </header>
        <main className="min-w-0 flex-1 p-6">
          <Outlet />
        </main>
      </div>
    </div>
  )
}