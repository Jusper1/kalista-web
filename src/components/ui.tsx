import { useEffect } from 'react'
import type { ReactNode, InputHTMLAttributes, SelectHTMLAttributes, TextareaHTMLAttributes } from 'react'

export const inputCls =
  'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-brand focus:ring-1 focus:ring-brand disabled:bg-slate-100'

export function Button({
  variant = 'primary',
  className = '',
  ...p
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'ghost' | 'danger' }) {
  const base =
    'inline-flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition disabled:opacity-60 disabled:cursor-not-allowed'
  const v = {
    primary: 'bg-brand text-white hover:bg-brand-dark',
    ghost: 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50',
    danger: 'bg-red-600 text-white hover:bg-red-700',
  }[variant]
  return <button className={`${base} ${v} ${className}`} {...p} />
}

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-xl bg-white p-4 shadow-sm ring-1 ring-slate-200 ${className}`}>{children}</div>
}

export function PageHeader({
  title,
  subtitle,
  actions,
}: {
  title: string
  subtitle?: string
  actions?: ReactNode
}) {
  return (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-brand px-5 py-4 text-white">
      <div>
        <h1 className="text-lg font-semibold">{title}</h1>
        {subtitle && <p className="text-sm text-white/80">{subtitle}</p>}
      </div>
      <div className="flex items-center gap-2">{actions}</div>
    </div>
  )
}

export function Stat({ label, value, tone = 'default' }: { label: string; value: ReactNode; tone?: 'default' | 'danger' }) {
  return (
    <Card>
      <div className="text-sm text-slate-500">{label}</div>
      <div className={`mt-1 text-2xl font-semibold ${tone === 'danger' ? 'text-red-600' : ''}`}>{value}</div>
    </Card>
  )
}

const tones: Record<string, string> = {
  tinggi: 'bg-red-100 text-red-700',
  sedang: 'bg-amber-100 text-amber-700',
  rendah: 'bg-emerald-100 text-emerald-700',
  selesai: 'bg-emerald-100 text-emerald-700',
  disetujui: 'bg-emerald-100 text-emerald-700',
  final: 'bg-emerald-100 text-emerald-700',
  dikerjakan: 'bg-sky-100 text-sky-700',
  dijadwalkan: 'bg-sky-100 text-sky-700',
  menunggu_persetujuan: 'bg-amber-100 text-amber-700',
  draft: 'bg-slate-100 text-slate-600',
  belum_mulai: 'bg-slate-100 text-slate-600',
  terlambat: 'bg-red-100 text-red-700',
  dibatalkan: 'bg-red-100 text-red-700',
  ditolak: 'bg-red-100 text-red-700',
  perlu_revisi: 'bg-orange-100 text-orange-700',
  dijadwal_ulang: 'bg-orange-100 text-orange-700',
}

export function Badge({ children, tone }: { children: ReactNode; tone?: string }) {
  const cls = (tone && tones[tone]) || 'bg-slate-100 text-slate-600'
  return <span className={`inline-block rounded-full px-2 py-0.5 text-xs font-medium ${cls}`}>{children}</span>
}

export function Spinner() {
  return <div className="p-6 text-center text-sm text-slate-500">Memuat…</div>
}

export function ErrorBox({ msg }: { msg: string }) {
  return <div className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{msg}</div>
}

export function Empty({ children = 'Belum ada data.' }: { children?: ReactNode }) {
  return <div className="p-8 text-center text-sm text-slate-500">{children}</div>
}

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <label className="block space-y-1">
      <span className="text-sm font-medium text-slate-700">{label}</span>
      {children}
      {hint && <span className="block text-xs text-slate-500">{hint}</span>}
    </label>
  )
}

export const Input = (p: InputHTMLAttributes<HTMLInputElement>) => <input {...p} className={`${inputCls} ${p.className ?? ''}`} />
export const Select = (p: SelectHTMLAttributes<HTMLSelectElement>) => <select {...p} className={`${inputCls} ${p.className ?? ''}`} />
export const Textarea = (p: TextareaHTMLAttributes<HTMLTextAreaElement>) => (
  <textarea {...p} className={`${inputCls} ${p.className ?? ''}`} />
)

export function Modal({
  title,
  onClose,
  children,
  wide,
}: {
  title: string
  onClose: () => void
  children: ReactNode
  wide?: boolean
}) {
  useEffect(() => {
    const h = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [onClose])
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/40 p-4" onMouseDown={onClose}>
      <div
        className={`my-8 w-full ${wide ? 'max-w-3xl' : 'max-w-xl'} rounded-xl bg-white p-5 shadow-xl`}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold">{title}</h2>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-700" aria-label="Tutup">
            ✕
          </button>
        </div>
        {children}
      </div>
    </div>
  )
}

export function Pagination({
  meta,
  onPage,
}: {
  meta?: { page: number; per_page: number; total: number }
  onPage: (p: number) => void
}) {
  if (!meta || meta.total === 0) return null
  const last = Math.max(1, Math.ceil(meta.total / meta.per_page))
  const from = (meta.page - 1) * meta.per_page + 1
  const to = Math.min(meta.total, meta.page * meta.per_page)
  return (
    <div className="flex items-center justify-between px-2 pt-3 text-sm text-slate-500">
      <span>
        Menampilkan {from}–{to} dari {meta.total}
      </span>
      <div className="flex items-center gap-1">
        <Button variant="ghost" disabled={meta.page <= 1} onClick={() => onPage(meta.page - 1)}>
          ‹
        </Button>
        <span className="px-2">
          {meta.page} / {last}
        </span>
        <Button variant="ghost" disabled={meta.page >= last} onClick={() => onPage(meta.page + 1)}>
          ›
        </Button>
      </div>
    </div>
  )
}

export function Avatar({ nama }: { nama: string }) {
  const ini = nama
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join('')
  return (
    <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-brand-soft text-xs font-semibold text-brand">
      {ini}
    </span>
  )
}
