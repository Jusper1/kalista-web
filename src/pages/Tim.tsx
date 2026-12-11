import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { errorMessage, get } from '@/lib/api'
import { Avatar, Badge, Card, ErrorBox, Input, PageHeader, Spinner, Stat } from '@/components/ui'
import { iso, jam, label } from '@/lib/format'

interface Anggota {
  user_id: number
  name: string
  status: string
  keterangan: string | null
  jadwal: { judul: string; jam_mulai: string; jam_selesai: string }[] | null
  sedang_meeting_sampai: string | null
}

export default function Tim() {
  const [tanggal, setTanggal] = useState(iso(new Date()))
  const [cari, setCari] = useState('')
  const q = useQuery({
    queryKey: ['availability', tanggal],
    queryFn: () => get<{ tanggal: string; data: Anggota[] }>('/api/events/availability', { tanggal }),
  })
  const semua = q.data?.data ?? []
  const rows = semua.filter((a) => a.name.toLowerCase().includes(cari.toLowerCase()))
  const sedangMeeting = semua.filter((a) => a.sedang_meeting_sampai).length
  const wfhCuti = semua.filter((a) => a.status !== 'kantor').length

  return (
    <div className="space-y-4">
      <PageHeader title="Manajemen Tim" subtitle="Ketersediaan anggota tim pada tanggal terpilih" />
      <div className="grid gap-4 sm:grid-cols-3">
        <Stat label="Total Anggota" value={semua.length} />
        <Stat label="Sedang Meeting / Event" value={sedangMeeting} />
        <Stat label="WFH atau Cuti" value={wfhCuti} />
      </div>
      <Card>
        <div className="mb-3 flex gap-2">
          <Input type="date" className="!w-auto" value={tanggal} onChange={(e) => setTanggal(e.target.value)} />
          <Input className="!w-64" placeholder="Cari nama…" value={cari} onChange={(e) => setCari(e.target.value)} />
        </div>
        {q.isLoading && <Spinner />}
        {q.isError && <ErrorBox msg={errorMessage(q.error)} />}
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {rows.map((a) => (
            <div key={a.user_id} className="rounded-lg border p-3">
              <div className="flex items-center gap-2">
                <Avatar nama={a.name} />
                <div className="font-medium">{a.name}</div>
              </div>
              <div className="mt-2 text-sm">
                {a.sedang_meeting_sampai
                  ? <Badge tone="dijadwalkan">Sedang meeting sampai {jam(a.sedang_meeting_sampai)}</Badge>
                  : <Badge tone={a.status === 'kantor' ? 'selesai' : 'sedang'}>{a.status === 'kantor' ? 'Tersedia' : label(a.status)}</Badge>}
                {a.keterangan && <span className="ml-2 text-xs text-slate-500">{a.keterangan}</span>}
              </div>
              {(a.jadwal ?? []).map((j, i) => (
                <div key={i} className="mt-1 text-xs text-slate-500">{jam(j.jam_mulai)}–{jam(j.jam_selesai)} · {j.judul}</div>
              ))}
            </div>
          ))}
        </div>
      </Card>
    </div>
  )
}
