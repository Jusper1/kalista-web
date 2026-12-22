import { useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { download, errorMessage, getList } from '@/lib/api'
import { useAuth } from '@/auth/AuthContext'
import { Button, Stat } from '@/components/ui'
import { jam, tgl } from '@/lib/format'
import ResourceList, { fmt } from './ResourceList'

/* ───────────── MoM dan WFH ───────────── */

export function Mom() {
  const nav = useNavigate()
  const { can } = useAuth()
  const summary = useQuery({ queryKey: ['mom-ui-summary'], queryFn: () => getList<Record<string, unknown>>('/api/mom', { per_page: 100 }) })
  const records = summary.data?.data ?? []
  const shared = records.filter((r) => r.status !== 'draft').length
  const drafts = records.filter((r) => r.status === 'draft').length
  const people = records.reduce((sum, r) => sum + Number(r.jumlah_peserta ?? 0), 0)
  return (
    <div className="mom-page mom-list space-y-4">
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <Stat label="Total Minutes of Meeting" value={summary.isLoading ? '–' : records.length} icon="calendar" />
      <Stat label="MoM Draft" value={summary.isLoading ? '–' : drafts} icon="fileText" />
      <Stat label="MoM Dibagikan" value={summary.isLoading ? '–' : shared} icon="checkCircle" />
      <Stat label="Total Peserta" value={summary.isLoading ? '–' : people} icon="users" />
    </div>
    <ResourceList
      title="Minutes of Meeting"
      subtitle="Catatan rapat tim IT KUT, hanya bisa dilihat peserta yang diundang"
      menu="mom"
      endpoint="/api/mom"
      deletable
      actions={can('mom', 'buat') && <Button variant="ghost" className="!text-brand" onClick={() => nav('/mom/baru')}>+ Buat MoM</Button>}
      onRowClick={(r) => nav(`/mom/${r.id}`)}
      rowActions={(r) => (
        <>
          <button className="text-xs text-brand hover:underline" onClick={() => nav(`/mom/${r.id}`)}>Detail</button>
          {r.status === 'draft' && can('mom', 'ubah') && (
            <button className="text-xs text-brand hover:underline" onClick={() => nav(`/mom/${r.id}/ubah`)}>Ubah</button>
          )}
          <button className="text-xs text-brand hover:underline" onClick={() => download(`/api/mom/${r.id}/download`, `mom-${r.id}.docx`).catch((e) => alert(errorMessage(e)))}>
            Unduh
          </button>
        </>
      )}
      columns={[
        { header: 'Meeting', key: 'judul_event' },
        { header: 'Tanggal', key: 'tanggal', render: fmt.tgl('tanggal') },
        { header: 'Waktu', key: 'jam_mulai', render: (r) => `${jam(r.jam_mulai as string)}–${jam(r.jam_selesai as string)}` },
        { header: 'Notulen', key: 'notulen_nama' },
        { header: 'Peserta', key: 'jumlah_peserta' },
        { header: 'Status', key: 'status', render: fmt.badge('status') },
      ]}
    />
    </div>
  )
}

export function Wfh() {
  const nav = useNavigate()
  const { can } = useAuth()
  return (
    <ResourceList
      title="Work From Home"
      subtitle="Riwayat laporan WFH dan status persetujuannya"
      menu="wfh"
      endpoint="/api/wfh"
      deletable
      searchable={false}
      actions={can('wfh', 'buat') && <Button variant="ghost" className="!text-brand" onClick={() => nav('/wfh/baru')}>+ Buat Form WFH</Button>}
      columns={[
        { header: 'Tanggal', key: 'tanggal', render: (r) => tgl(r.tanggal as string) },
        { header: 'Jam', key: 'jam_mulai', render: (r) => `${jam(r.jam_mulai as string)}–${jam(r.jam_selesai as string)}` },
        { header: 'Lokasi kerja', key: 'lokasi_kerja' },
        { header: 'Status', key: 'status', render: fmt.badge('status') },
      ]}
    />
  )
}