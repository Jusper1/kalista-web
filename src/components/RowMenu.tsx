import { useCallback, useEffect, useRef, useState } from 'react'
import { Icon } from './icons'
import type { IconName } from './icons'

export interface RowMenuItem {
  label: string
  icon?: IconName
  danger?: boolean
  onClick: () => void
}

/**
 * Menu "…" di ujung baris tabel. Dropdown memakai posisi fixed supaya tidak terpotong
 * oleh container tabel yang overflow-x-auto, dan membuka ke atas bila dekat tepi bawah layar.
 */
export default function RowMenu({ items, label = 'Aksi' }: { items: RowMenuItem[]; label?: string }) {
  const btn = useRef<HTMLButtonElement>(null)
  const box = useRef<HTMLDivElement>(null)
  const [pos, setPos] = useState<{ top: number; right: number } | null>(null)
  const close = useCallback(() => setPos(null), [])

  useEffect(() => {
    if (!pos) return
    const down = (e: MouseEvent) => {
      const t = e.target as Node
      if (!box.current?.contains(t) && !btn.current?.contains(t)) close()
    }
    const key = (e: KeyboardEvent) => e.key === 'Escape' && close()
    document.addEventListener('mousedown', down, true)
    document.addEventListener('keydown', key)
    window.addEventListener('scroll', close, true)
    window.addEventListener('resize', close)
    return () => {
      document.removeEventListener('mousedown', down, true)
      document.removeEventListener('keydown', key)
      window.removeEventListener('scroll', close, true)
      window.removeEventListener('resize', close)
    }
  }, [pos, close])

  const toggle = (e: React.MouseEvent) => {
    e.stopPropagation()
    if (pos) return close()
    const r = btn.current!.getBoundingClientRect()
    const tinggi = items.length * 40 + 12
    const top = r.bottom + tinggi > window.innerHeight ? r.top - tinggi - 4 : r.bottom + 4
    setPos({ top, right: window.innerWidth - r.right })
  }

  return (
    <>
      <button
        ref={btn}
        type="button"
        onClick={toggle}
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={!!pos}
        className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100"
      >
        <Icon name="more" size={18} />
      </button>
      {pos && (
        <div
          ref={box}
          role="menu"
          style={{ top: pos.top, right: pos.right }}
          className="fixed z-50 w-48 rounded-xl bg-white p-1.5 shadow-xl ring-1 ring-slate-200"
        >
          {items.map((it) => (
            <button
              key={it.label}
              role="menuitem"
              onClick={(e) => {
                e.stopPropagation()
                close()
                it.onClick()
              }}
              className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm hover:bg-slate-50 ${it.danger ? 'text-red-600' : 'text-slate-700'}`}
            >
              {it.icon && <Icon name={it.icon} size={16} />}
              {it.label}
            </button>
          ))}
        </div>
      )}
    </>
  )
}