import { useState } from 'react'
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { errorMessage, getList, send } from '@/lib/api'
import { Button, Empty, ErrorBox, PageHeader, Pagination, Spinner } from '@/components/ui'
import { NotifItem } from '@/components/NotificationBell'
import { PRATINJAU_NOTIFIKASI, contohNotif } from '@/lib/notif'
import type { Notif } from '@/lib/notif'

/** Daftar lengkap notifikasi (tujuan tautan "Lihat semua notifikasi" di lonceng). */
export default function Notifikasi() {
  const qc = useQueryClient()
  const [page, setPage] = useState(1)
  const [contoh] = useState<Notif[]>(() => contohNotif())
  const list = useQuery({
    queryKey: ['notif-list', 'halaman', page],
    queryFn: () => getList<Notif>('/api/notifications', { page, per_page: 10 }),
    placeholderData: keepPreviousData,
  })
  const refresh = () => {
    qc.invalidateQueries({ queryKey: ['notif-count'] })
    qc.invalidateQueries({ queryKey: ['notif-list'] })
  }
  const readOne = useMutation({ mutationFn: (id: number) => send('put', `/api/notifications/${id}/read`), onSuccess: refresh })
  const readAll = useMutation({ mutationFn: () => send('put', '/api/notifications/read-all'), onSuccess: refresh })

  const asli = list.data?.data ?? []
  const pakaiContoh = PRATINJAU_NOTIFIKASI && list.isSuccess && asli.length === 0 && page === 1
  const items = pakaiContoh ? contoh : asli

  return (
    <div>
      <PageHeader
        title="Notifikasi"
        subtitle="Semua pemberitahuan untuk akunmu"
        actions={
          <Button variant="light" disabled={pakaiContoh || readAll.isPending} onClick={() => readAll.mutate()}>
            Tandai semua dibaca
          </Button>
        }
      />
      <div className="overflow-hidden rounded-xl bg-white shadow-sm ring-1 ring-slate-200/70">
        {list.isLoading && <Spinner />}
        {list.isError && <div className="p-4"><ErrorBox msg={errorMessage(list.error)} /></div>}
        {list.isSuccess && items.length === 0 && <Empty icon="bell" title="Belum ada notifikasi">Pemberitahuan baru akan muncul di sini.</Empty>}
        {items.map((n) => (
          <NotifItem key={n.id} n={n} onClick={() => !pakaiContoh && !n.dibaca_at && readOne.mutate(n.id)} />
        ))}
      </div>
      {!pakaiContoh && <Pagination meta={list.data?.meta} onPage={setPage} unit="notifikasi" />}
    </div>
  )
}