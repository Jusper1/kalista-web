import { useMemo, useRef, useState } from 'react'
import { Avatar } from './ui'
import { Icon } from './icons'
import { useClickOutside } from './useClickOutside'

interface User {
  id: number
  name: string
}

/**
 * Kolom "Ditugaskan ke": chip anggota terpilih (dengan jumlah tugas aktif) + kolom ketik untuk
 * mencari & menambah anggota lain, seperti pada desain.
 */
export default function PenerimaPicker({
  users,
  value,
  onChange,
  aktif,
  max = 20,
}: {
  users: User[]
  value: number[]
  onChange: (ids: number[]) => void
  /** id user -> jumlah tugas aktif (dari /api/tugas/periksa). */
  aktif?: Record<number, number>
  max?: number
}) {
  const [q, setQ] = useState('')
  const [open, setOpen] = useState(false)
  const wrap = useRef<HTMLDivElement>(null)
  const input = useRef<HTMLInputElement>(null)
  useClickOutside(wrap, open, () => setOpen(false))

  const byId = useMemo(() => new Map(users.map((u) => [u.id, u])), [users])
  const kandidat = useMemo(
    () => users.filter((u) => !value.includes(u.id) && u.name.toLowerCase().includes(q.trim().toLowerCase())).slice(0, 30),
    [users, value, q],
  )
  const tambah = (id: number) => {
    if (value.length >= max) return
    onChange([...value, id])
    setQ('')
    input.current?.focus()
  }
  const hapus = (id: number) => onChange(value.filter((x) => x !== id))

  return (
    <div ref={wrap} className="relative">
      <div
        onClick={() => {
          input.current?.focus()
          setOpen(true)
        }}
        className="flex min-h-[46px] cursor-text flex-wrap items-center gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-2 focus-within:border-brand focus-within:ring-1 focus-within:ring-brand"
      >
        {value.map((id) => {
          const u = byId.get(id)
          if (!u) return null
          return (
            <span key={id} className="inline-flex items-center gap-1.5 rounded-full bg-[#e3f2f2] py-1 pl-1 pr-2 text-[13px] text-slate-800">
              <Avatar nama={u.name} size="sm" />
              <span className="font-medium">{u.name}</span>
              {aktif?.[id] != null && <span className="text-xs text-slate-500">{aktif[id]} aktif</span>}
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation()
                  hapus(id)
                }}
                className="rounded-full p-0.5 text-slate-500 hover:bg-white hover:text-slate-800"
                aria-label={`Hapus ${u.name}`}
              >
                <Icon name="x" size={12} />
              </button>
            </span>
          )
        })}
        <input
          ref={input}
          value={q}
          onChange={(e) => {
            setQ(e.target.value)
            setOpen(true)
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              if (kandidat[0]) tambah(kandidat[0].id)
            } else if (e.key === 'Backspace' && !q && value.length) hapus(value[value.length - 1]!)
          }}
          placeholder={value.length >= max ? `Maksimal ${max} anggota` : 'Tambah anggota…'}
          disabled={value.length >= max}
          className="min-w-[8rem] flex-1 bg-transparent py-1 text-sm outline-none placeholder:text-slate-400"
        />
      </div>
      {open && (
        <ul className="absolute z-20 mt-1 max-h-56 w-full overflow-y-auto rounded-lg bg-white py-1 shadow-xl ring-1 ring-slate-200">
          {kandidat.length === 0 && <li className="px-3 py-2 text-sm text-slate-500">Tidak ada anggota yang cocok.</li>}
          {kandidat.map((u) => (
            <li key={u.id}>
              <button
                type="button"
                onClick={() => tambah(u.id)}
                className="flex w-full items-center gap-2.5 px-3 py-2 text-left text-sm hover:bg-slate-50"
              >
                <Avatar nama={u.name} size="sm" />
                {u.name}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}