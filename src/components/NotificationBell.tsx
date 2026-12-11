import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { get, getList, send } from '@/lib/api'
import { tgl, jam } from '@/lib/format'

interface Notif {
  id: number
  tipe: string
  judul: string
  isi: string | null
  dibaca_at: string | null
  created_at: string
}

export default function NotificationBell() {
  const [open, setOpen] = useState(false)
  const qc = useQueryClient()

  const count = useQuery({
    queryKey: ['notif-count'],
    queryFn: () => get<{ jumlah: number }>('/api/notifications/unread-count'),
    refetchInterval: 60_000,
  })
  const list = useQuery({
    queryKey: ['notif-list'],
    queryFn: () => getList<Notif>('/api/notifications', { per_page: 8 }),
    enabled: open,
  })
  const refresh = () => {
    qc.invalidateQueries({ queryKey: ['notif-count'] })
    qc.invalidateQueries({ queryKey: ['notif-list'] })
  }
  const readOne = useMutation({ mutationFn: (id: number) => send('put', `/api/notifications/${id}/read`), onSuccess: refresh })
  const readAll = useMutation({ mutationFn: () => send('put', '/api/notifications/read-all'), onSuccess: refresh })

  const n = count.data?.jumlah ?? 0
  return (
    <div className="relative">
      <button
        onClick={() => setOpen((v) => !v)}
        className="relative rounded-full p-2 text-slate-600 hover:bg-slate-100"
        aria-label="Notifikasi"
      >
        🔔
        {n > 0 && (
          <span className="absolute right-0 top-0 min-w-4 rounded-full bg-red-500 px-1 text-center text-[10px] leading-4 text-white">
            {n > 99 ? '99+' : n}
          </span>
        )}
      </button>
      {open && (
        <div className="absolute right-0 z-40 mt-2 w-80 rounded-xl bg-white shadow-xl ring-1 ring-slate-200">
          <div className="flex items-center justify-between border-b px-4 py-2 text-sm">
            <b>Notifikasi</b>
            <button className="text-brand hover:underline disabled:opacity-50" disabled={n === 0} onClick={() => readAll.mutate()}>
              Tandai semua dibaca
            </button>
          </div>
          <div className="max-h-96 overflow-y-auto">
            {list.data?.data.length === 0 && <div className="p-6 text-center text-sm text-slate-500">Tidak ada notifikasi.</div>}
            {list.data?.data.map((x) => (
              <button
                key={x.id}
                onClick={() => !x.dibaca_at && readOne.mutate(x.id)}
                className={`block w-full border-b px-4 py-3 text-left text-sm hover:bg-slate-50 ${x.dibaca_at ? '' : 'bg-brand-soft/50'}`}
              >
                <div className="font-medium">{x.judul}</div>
                {x.isi && <div className="text-slate-600">{x.isi}</div>}
                <div className="mt-1 text-xs text-slate-400">
                  {tgl(x.created_at)} {jam(x.created_at.slice(11))}
                </div>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
