import { useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '@/auth/AuthContext'
import { Avatar } from './ui'
import { Icon } from './icons'
import type { IconName } from './icons'
import { useClickOutside } from './useClickOutside'

function Item({ icon, label, onClick, danger, soon }: { icon: IconName; label: string; onClick?: () => void; danger?: boolean; soon?: boolean }) {
  return (
    <button
      onClick={onClick}
      disabled={soon}
      className={`flex w-full items-center gap-3 px-4 py-2.5 text-left text-sm ${danger ? 'text-red-600 hover:bg-red-50' : 'text-slate-600 hover:bg-slate-50'} disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:bg-transparent`}
    >
      <Icon name={icon} size={16} />
      <span className="flex-1">{label}</span>
      {soon && <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-500">Segera</span>}
    </button>
  )
}

/** Menu profil di pojok kanan atas: avatar + panah, dropdown berisi akun & keluar. */
export default function UserMenu() {
  const { me, logout } = useAuth()
  const nav = useNavigate()
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  useClickOutside(ref, open, () => setOpen(false))

  const go = (to: string) => {
    setOpen(false)
    nav(to)
  }
  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen((v) => !v)}
        className="flex items-center gap-1.5 rounded-full py-0.5 pl-0.5 pr-1.5 hover:bg-slate-100"
        aria-label="Menu akun"
        aria-expanded={open}
      >
        <span className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-[#fde9c8] text-sm font-semibold text-[#b9741a]">
          {(me?.name ?? '?').split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join('')}
        </span>
        <Icon name="chevronDown" size={16} className="text-slate-500" />
      </button>
      {open && (
        <div className="absolute right-0 z-40 mt-2 w-72 overflow-hidden rounded-xl bg-white shadow-xl ring-1 ring-slate-200">
          <div className="flex items-center gap-3 px-4 py-3.5">
            <Avatar nama={me?.name ?? '?'} size="lg" />
            <div className="min-w-0">
              <div className="truncate text-sm font-semibold text-slate-800">{me?.name}</div>
              {(me?.jabatan || me?.nama_role) && <div className="truncate text-xs text-slate-500">{me?.jabatan ?? me?.nama_role}</div>}
              <div className="truncate text-xs text-slate-500">{me?.email}</div>
            </div>
          </div>
          <div className="border-t border-slate-100 py-1">
            <Item icon="user" label="Profil" onClick={() => go('/profil')} />
            <Item icon="penLine" label="Tanda tangan digital" onClick={() => go('/profil')} />
            <Item icon="settings" label="Pengaturan notifikasi" soon />
          </div>
          <div className="border-t border-slate-100 py-1">
            <Item
              icon="logout"
              label="Keluar"
              danger
              onClick={async () => {
                setOpen(false)
                await logout()
                nav('/login', { replace: true })
              }}
            />
          </div>
        </div>
      )}
    </div>
  )
}