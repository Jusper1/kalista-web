import { useMemo, useRef, useState } from 'react'
import { Icon } from './icons'
import { inputCls } from './ui'
import { useClickOutside } from './useClickOutside'

export interface SearchOption {
  value: string
  label: string
  sub?: string
}

/** Dropdown dengan kolom cari (pilih satu). Tampilan mengikuti <Select> biasa. */
export default function SearchSelect({
  options,
  value,
  onChange,
  placeholder = 'Cari…',
  empty = 'Tidak ada hasil.',
}: {
  options: SearchOption[]
  value: string
  onChange: (v: string) => void
  placeholder?: string
  empty?: string
}) {
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState('')
  const ref = useRef<HTMLDivElement>(null)
  useClickOutside(ref, open, () => setOpen(false))
  const terpilih = options.find((o) => o.value === value)
  const hasil = useMemo(() => {
    const k = q.trim().toLowerCase()
    return options.filter((o) => !k || `${o.label} ${o.sub ?? ''}`.toLowerCase().includes(k)).slice(0, 50)
  }, [options, q])

  return (
    <div ref={ref} className="relative">
      <div className="relative">
        <input
          value={open ? q : (terpilih?.label ?? '')}
          onChange={(e) => {
            setQ(e.target.value)
            setOpen(true)
          }}
          onFocus={() => {
            setQ('')
            setOpen(true)
          }}
          placeholder={placeholder}
          className={`${inputCls} pr-9`}
          role="combobox"
          aria-expanded={open}
          autoComplete="off"
        />
        <Icon name="chevronDown" size={16} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-400" />
      </div>
      {open && (
        <ul className="absolute z-30 mt-1 max-h-60 w-full overflow-y-auto rounded-lg bg-white py-1 shadow-xl ring-1 ring-slate-200">
          {hasil.length === 0 && <li className="px-3 py-2 text-sm text-slate-500">{empty}</li>}
          {hasil.map((o) => (
            <li key={o.value}>
              <button
                type="button"
                onClick={() => {
                  onChange(o.value)
                  setOpen(false)
                }}
                className={`flex w-full flex-col px-3 py-2 text-left text-sm hover:bg-slate-50 ${o.value === value ? 'bg-[#e8f6f5]' : ''}`}
              >
                <span className="text-slate-800">{o.label}</span>
                {o.sub && <span className="text-xs text-slate-500">{o.sub}</span>}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}