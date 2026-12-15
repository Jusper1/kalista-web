import { useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { get, getList, send } from '@/lib/api'
import { lalu } from '@/lib/format'
import { PRATINJAU_NOTIFIKASI, contohNotif, ikonNotif } from '@/lib/notif'
import type { Notif } from '@/lib/notif'
import { Icon } from './icons'
import { useClickOutside } from './useClickOutside'

export function NotifItem({ n, onClick }: { n: Notif; onClick?: () => void }) {
  const baru = !n.dibaca_at
  return (
    <button
      onClick={onClick}
      className={`flex w-full items-start gap-3 border-b border-slate-100 px-4 py-3 text-left last:border-0 hover:bg-slate-50 ${baru ? 'bg-[#e8f6f5]' : ''}`}
    >
      <span className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#d6efec] text-brand">
        <Icon name={ikonNotif(n.tipe)} size={16} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[13px] font-semibold text-slate-800">{n.judul}</span>
        {n.isi && <span className="block truncate text-xs text-slate-500">{n.isi}</span>}
        <span className="mt-0.5 block text-xs text-slate-400">{lalu(n.created_at)}</span>
      </span>
      {baru && <span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-brand" aria-label="Belum dibaca" />}
    </button>
  )
}

export default function NotificationBell() {
  const [open, setOpen] = useState(false)
  const [contoh, setContoh] = useState<Notif[]>(() => contohNotif())
  const ref = useRef<HTMLDivElement>(null)
  const nav = useNavigate()
  const qc = useQueryClient()
  useClickOutside(ref, open, () => setOpen(false))

  const count = useQuery({
    queryKey: ['notif-count'],
    queryFn: () => get<{ jumlah: number }>('/api/notifications/unread-count'),
    refetchInterval: 60_000,
  })
  const list = useQuery({
    queryKey: ['notif-list'],
    queryFn: () => getList<Notif>('/api/notifications', { per_page: 5 }),
    refetchInterval: 60_000,
  })
  const refresh = () => {
    qc.invalidateQueries({ queryKey: ['notif-count'] })
    qc.invalidateQueries({ queryKey: ['notif-list'] })
  }
  const readOne = useMutation({ mutationFn: (id: number) => send('put', `/api/notifications/${id}/read`), onSuccess: refresh })
  const readAll = useMutation({ mutationFn: () => send('put', '/api/notifications/read-all'), onSuccess: refresh })

  const asli = list.data?.data ?? []
  const pakaiContoh = PRATINJAU_NOTIFIKASI && !list.isLoading && asli.length === 0
  const items = pakaiContoh ? contoh : asli
  const belumDibaca = pakaiContoh ? contoh.filter((x) => !x.dibaca_at).length : (count.data?.jumlah ?? 0)

  const tandai = (x: Notif) => {
    if (x.dibaca_at) return
    if (pakaiContoh) setContoh((c) => c.map((y) => (y.id === x.id ? { ...y, dibaca_at: '1' } : y)))
    else readOne.mutate(x.id)
  }
  const tandaiSemua = () => {
    if (pakaiContoh) setContoh((c) => c.map((y) => ({ ...y, dibaca_at: y.dibaca_at ?? '1' })))
    else readAll.mutate()
  }

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen((v) => !v)}
        className="relative inline-flex h-10 w-10 items-center justify-center rounded-full bg-[#d6efec] text-brand transition hover:bg-[#c3e8e4]"
        aria-label="Notifikasi"
        aria-expanded={open}
      >
        <Icon name="bell" size={18} />
        {belumDibaca > 0 && <span className="absolute right-1.5 top-1.5 h-2.5 w-2.5 rounded-full bg-red-500 ring-2 ring-white" />}
      </button>
      {open && (
        <div className="absolute right-0 z-40 mt-2 w-[340px] overflow-hidden rounded-xl bg-white shadow-xl ring-1 ring-slate-200">
          <div className="flex items-center justify-between px-4 py-3">
            <b className="text-sm">Notifikasi</b>
            <button className="text-[13px] font-medium text-brand hover:underline disabled:opacity-50" disabled={belumDibaca === 0} onClick={tandaiSemua}>
              Tandai semua dibaca
            </button>
          </div>
          <div className="max-h-[420px] overflow-y-auto border-t border-slate-100">
            {items.length === 0 && <div className="p-8 text-center text-sm text-slate-500">Tidak ada notifikasi.</div>}
            {items.map((x) => (
              <NotifItem key={x.id} n={x} onClick={() => tandai(x)} />
            ))}
          </div>
          <button
            onClick={() => {
              setOpen(false)
              nav('/notifikasi')
            }}
            className="block w-full border-t border-slate-100 py-3 text-center text-[13px] font-medium text-brand hover:bg-slate-50"
          >
            Lihat semua notifikasi
          </button>
        </div>
      )}
    </div>
  )
}