import { useEffect } from 'react'
import type { ReactNode, InputHTMLAttributes, SelectHTMLAttributes, TextareaHTMLAttributes } from 'react'
import { Icon } from './icons'
import type { IconName } from './icons'

export const inputCls =
  'w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none placeholder:text-slate-400 focus:border-brand focus:ring-1 focus:ring-brand disabled:bg-slate-100'

export function Button({
  variant = 'primary',
  className = '',
  ...p
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'ghost' | 'danger' | 'light' }) {
  const base =
    'inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-medium transition disabled:opacity-60 disabled:cursor-not-allowed'
  const v = {
    primary: 'bg-brand text-white hover:bg-brand-dark',
    ghost: 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50',
    danger: 'bg-red-600 text-white hover:bg-red-700',
    /** Tombol putih di atas header hijau. */
    light: 'bg-white text-brand hover:bg-brand-soft',
  }[variant]
  return <button className={`${base} ${v} ${className}`} {...p} />
}

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-xl bg-white p-4 shadow-sm ring-1 ring-slate-200/70 ${className}`}>{children}</div>
}

export function PageHeader({
  title,
  subtitle,
  actions,
}: {
  title: string
  subtitle?: ReactNode
  actions?: ReactNode
}) {
  return (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-linear-to-r from-[#00505a] to-[#0a8588] px-5 py-4 text-white shadow-sm">
      <div className="min-w-0">
        <h1 className="text-base font-semibold leading-tight">{title}</h1>
        {subtitle && <p className="mt-0.5 text-xs text-white/80">{subtitle}</p>}
      </div>
      <div className="flex items-center gap-2">{actions}</div>
    </div>
  )
}

/** Tombol ikon persegi putih untuk header (mis. refresh). */
export function HeaderIconButton({ icon, label, spinning, ...p }: { icon: IconName; label: string; spinning?: boolean } & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-white text-brand transition hover:bg-brand-soft disabled:opacity-60"
      {...p}
    >
      <Icon name={icon} size={16} className={spinning ? 'animate-spin' : ''} />
    </button>
  )
}

export function Stat({
  label,
  value,
  tone = 'default',
  icon,
}: {
  label: string
  value: ReactNode
  tone?: 'default' | 'danger'
  icon?: IconName
}) {
  return (
    <div className="flex items-center gap-3 rounded-xl bg-white p-3.5 shadow-sm ring-1 ring-slate-200/70">
      {icon && (
        <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-[#d6efec] text-brand">
          <Icon name={icon} size={20} />
        </span>
      )}
      <div className="min-w-0">
        <div className="truncate text-xs text-slate-500">{label}</div>
        <div className={`mt-0.5 text-2xl font-semibold leading-tight ${tone === 'danger' ? 'text-red-600' : 'text-slate-800'}`}>{value}</div>
      </div>
    </div>
  )
}

const tones: Record<string, string> = {
  tinggi: 'bg-red-100 text-red-700',
  sedang: 'bg-amber-100 text-amber-700',
  rendah: 'bg-slate-100 text-slate-600',
  selesai: 'bg-emerald-100 text-emerald-700',
  disetujui: 'bg-emerald-100 text-emerald-700',
  final: 'bg-emerald-100 text-emerald-700',
  dikerjakan: 'bg-blue-100 text-blue-700',
  dijadwalkan: 'bg-sky-100 text-sky-700',
  menunggu_persetujuan: 'bg-amber-100 text-amber-700',
  draft: 'bg-slate-100 text-slate-600',
  belum_mulai: 'bg-slate-100 text-slate-600',
  terlambat: 'bg-red-100 text-red-700',
  dibatalkan: 'bg-red-100 text-red-700',
  ditolak: 'bg-red-100 text-red-700',
  perlu_revisi: 'bg-orange-100 text-orange-700',
  dijadwal_ulang: 'bg-orange-100 text-orange-700',
  // jenis tugas
  development: 'bg-blue-100 text-blue-700',
  bug_fixing: 'bg-red-100 text-red-700',
  lainnya: 'bg-slate-100 text-slate-600',
  // ketepatan tugas selesai
  tepat_waktu: 'bg-[#d6efec] text-[#00666b]',
  lebih_cepat: 'bg-[#d6efec] text-[#00666b]',
  telat: 'bg-amber-100 text-amber-700',
  // status ketersediaan anggota tim
  tersedia: 'bg-[#d6efec] text-[#00666b]',
  meeting: 'bg-blue-100 text-blue-700',
  wfh: 'bg-amber-100 text-amber-700',
  cuti: 'bg-slate-100 text-slate-600',
  dinas: 'bg-sky-100 text-sky-700',
}

const dots: Record<string, string> = {
  tinggi: 'bg-red-500',
  sedang: 'bg-amber-500',
  rendah: 'bg-slate-400',
  dikerjakan: 'bg-blue-500',
  belum_mulai: 'bg-slate-400',
  terlambat: 'bg-red-500',
  selesai: 'bg-emerald-500',
  development: 'bg-blue-500',
  bug_fixing: 'bg-red-500',
  lainnya: 'bg-slate-400',
  tepat_waktu: 'bg-brand',
  lebih_cepat: 'bg-brand',
  telat: 'bg-amber-500',
  tersedia: 'bg-brand',
  meeting: 'bg-blue-500',
  wfh: 'bg-amber-500',
  cuti: 'bg-slate-400',
  dinas: 'bg-sky-500',
}

/** `dot` menambah titik berwarna di depan teks (gaya pill pada tabel). */
export function Badge({ children, tone, dot }: { children: ReactNode; tone?: string; dot?: boolean }) {
  const cls = (tone && tones[tone]) || 'bg-slate-100 text-slate-600'
  const dotCls = (tone && dots[tone]) || 'bg-slate-400'
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium ${cls}`}>
      {dot && <span className={`h-1.5 w-1.5 rounded-full ${dotCls}`} />}
      {children}
    </span>
  )
}

export function Spinner() {
  return <div className="p-6 text-center text-sm text-slate-500">Memuat…</div>
}

export function ErrorBox({ msg }: { msg: string }) {
  return <div className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{msg}</div>
}

/** Keadaan kosong. Dengan `icon` + `title` tampil seperti desain (lingkaran ikon + judul tebal). */
export function Empty({ children = 'Belum ada data.', icon, title }: { children?: ReactNode; icon?: IconName; title?: string }) {
  if (!icon && !title) return <div className="p-8 text-center text-sm text-slate-500">{children}</div>
  return (
    <div className="flex flex-col items-center px-6 py-14 text-center">
      {icon && (
        <span className="mb-4 inline-flex h-14 w-14 items-center justify-center rounded-full bg-[#d6efec] text-brand">
          <Icon name={icon} size={26} />
        </span>
      )}
      {title && <div className="text-base font-semibold text-slate-800">{title}</div>}
      <div className="mt-1 max-w-md text-sm text-slate-500">{children}</div>
    </div>
  )
}

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <label className="block space-y-1.5">
      <span className="text-[13px] font-medium text-slate-700">{label}</span>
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

/** Input pencarian dengan ikon kaca pembesar di kanan. */
export function SearchInput({ className = '', ...p }: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <div className={`relative ${className}`}>
      <input type="search" {...p} className={`${inputCls} pr-10 [&::-webkit-search-cancel-button]:appearance-none`} />
      <Icon name="search" size={16} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-400" />
    </div>
  )
}

export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`relative h-6 w-11 shrink-0 rounded-full transition ${checked ? 'bg-brand' : 'bg-slate-300'}`}
    >
      <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${checked ? 'left-[22px]' : 'left-0.5'}`} />
    </button>
  )
}

/** Kotak info (biru) / peringatan (kuning) / galat (merah) di dalam form. */
export function Notice({ tone = 'info', icon, children }: { tone?: 'info' | 'warning' | 'danger'; icon?: IconName; children: ReactNode }) {
  const cls = {
    info: 'bg-blue-50 text-blue-800',
    warning: 'bg-amber-50 text-amber-800 ring-1 ring-amber-200',
    danger: 'bg-red-50 text-red-700',
  }[tone]
  return (
    <div className={`flex items-start gap-2 rounded-lg px-3 py-2.5 text-[13px] leading-snug ${cls}`}>
      {icon && <Icon name={icon} size={16} className="mt-0.5" />}
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  )
}

export function Modal({
  title,
  subtitle,
  onClose,
  children,
  footer,
  wide,
}: {
  title: string
  subtitle?: string
  onClose: () => void
  children: ReactNode
  /** Bilah aksi di bawah (dipisah garis). Tanpa ini, tombol diletakkan sendiri di dalam children. */
  footer?: ReactNode
  wide?: boolean
}) {
  useEffect(() => {
    const h = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [onClose])
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-900/45 p-4" onMouseDown={onClose}>
      <div
        className={`my-6 w-full ${wide ? 'max-w-3xl' : 'max-w-[620px]'} rounded-2xl bg-white shadow-2xl`}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-slate-100 px-6 pb-4 pt-5">
          <div>
            <h2 className="text-lg font-semibold leading-tight">{title}</h2>
            {subtitle && <p className="mt-1 text-[13px] text-slate-500">{subtitle}</p>}
          </div>
          <button onClick={onClose} className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700" aria-label="Tutup">
            <Icon name="x" size={18} />
          </button>
        </div>
        <div className="px-6 py-5">{children}</div>
        {footer && <div className="flex justify-end gap-2 rounded-b-2xl border-t border-slate-100 bg-slate-50/60 px-6 py-4">{footer}</div>}
      </div>
    </div>
  )
}

function pageList(cur: number, last: number): (number | '…')[] {
  if (last <= 5) return Array.from({ length: last }, (_, i) => i + 1)
  const set = new Set([1, last, cur - 1, cur, cur + 1].filter((n) => n >= 1 && n <= last))
  const out: (number | '…')[] = []
  let prev = 0
  for (const n of [...set].sort((a, b) => a - b)) {
    if (n - prev > 1) out.push('…')
    out.push(n)
    prev = n
  }
  return out
}

export function Pagination({
  meta,
  onPage,
  unit,
  text,
}: {
  meta?: { page: number; per_page: number; total: number }
  onPage: (p: number) => void
  /** Kata benda di akhir teks, mis. "tugas aktif". */
  unit?: string
  /** Ganti seluruh teks di kiri (mis. bila perlu menyebut periode). */
  text?: string
}) {
  if (!meta || meta.total === 0) return null
  const last = Math.max(1, Math.ceil(meta.total / meta.per_page))
  const from = (meta.page - 1) * meta.per_page + 1
  const to = Math.min(meta.total, meta.page * meta.per_page)
  const nav = 'inline-flex h-8 min-w-8 items-center justify-center rounded-md border border-slate-200 bg-white px-2 text-sm text-slate-600 hover:bg-slate-50 disabled:opacity-40 disabled:hover:bg-white'
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 px-1 pt-4 text-[13px] text-slate-500">
      <span>{text ?? `Menampilkan ${from} sampai ${to} dari ${meta.total}${unit ? ` ${unit}` : ''}`}</span>
      <div className="flex items-center gap-1.5">
        <button className={nav} disabled={meta.page <= 1} onClick={() => onPage(meta.page - 1)} aria-label="Sebelumnya">
          <Icon name="chevronLeft" size={15} />
        </button>
        {pageList(meta.page, last).map((n, i) =>
          n === '…' ? (
            <span key={`e${i}`} className="px-1">…</span>
          ) : (
            <button
              key={n}
              onClick={() => onPage(n)}
              aria-current={n === meta.page ? 'page' : undefined}
              className={`${nav} ${n === meta.page ? '!border-brand !bg-brand font-semibold !text-white hover:!bg-brand' : ''}`}
            >
              {n}
            </button>
          ),
        )}
        <button className={nav} disabled={meta.page >= last} onClick={() => onPage(meta.page + 1)} aria-label="Berikutnya">
          <Icon name="chevronRight" size={15} />
        </button>
      </div>
    </div>
  )
}

const WARNA_AVATAR = [
  'bg-[#cfeeea] text-[#00666b]',
  'bg-[#fde9c8] text-[#b9741a]',
  'bg-[#dbe7fb] text-[#1d4ed8]',
  'bg-[#ebe3fb] text-[#6d28d9]',
  'bg-[#fbdfe8] text-[#be185d]',
]

export function Avatar({ nama, size = 'md', warna }: { nama: string; size?: 'sm' | 'md' | 'lg' | 'xl'; warna?: boolean }) {
  const ini = nama
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join('')
  const sz = { sm: 'h-6 w-6 text-[10px]', md: 'h-7 w-7 text-xs', lg: 'h-10 w-10 text-sm', xl: 'h-12 w-12 text-base' }[size]
  const idx = [...nama].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7) % WARNA_AVATAR.length
  const cls = warna ? WARNA_AVATAR[idx] : WARNA_AVATAR[0]
  return <span className={`inline-flex shrink-0 items-center justify-center rounded-full font-semibold ${cls} ${sz}`}>{ini}</span>
}