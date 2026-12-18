import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { errorMessage, get, getList } from '@/lib/api'
import { useAuth } from '@/auth/AuthContext'
import { Badge, Button, Card, Empty, ErrorBox, Input, PageHeader, Select, Spinner, Stat } from '@/components/ui'
import { iso } from '@/lib/format'
import { STATUS_WFH, hariTgl, jamKerja } from '@/lib/wfh'
import type { WfhRow } from '@/lib/wfh'

export default function WfhList() {
  const nav = useNavigate()
  const { me, can } = useAuth()
  const [bulan, setBulan] = useState(iso(new Date()).slice(0, 7))
  const [status, setStatus] = useState('')
  const [tampil, setTampil] = useState<'saya' | 'persetujuan'>('saya')

  const ringkas = useQuery({
    queryKey: ['wfh', 'summary', bulan],
    queryFn: () => get<{ ringkasan: { hari_wfh: number; disetujui: number; menunggu_persetujuan: number; perlu_revisi: number } }>('/api/wfh/summary', { bulan }),
  })
  const list = useQuery({
    queryKey: ['wfh', 'list', bulan, status],
    queryFn: () => getList<WfhRow>('/api/wfh', { bulan, status, per_page: 100 }),
  })

  const semua = list.data?.data ?? []
  const rows = semua.filter((r) =>
    tampil === 'saya'
      ? r.user_id === me?.id
      : r.user_id !== me?.id && (r.persetujuan ?? []).some((p) => p.approver_id === me?.id),
  )
  const r = ringkas.data?.ringkasan
  const perluSaya = semua.filter((x) => x.user_id !== me?.id && x.status === 'menunggu_persetujuan' && (x.persetujuan ?? []).some((p) => p.approver_id === me?.id && p.status === 'menunggu')).length

  return (
    <div className="space-y-4 wfh-page wfh-list">
      <PageHeader
        title="Work From Home"
        subtitle="Riwayat laporan WFH dan status persetujuannya"
        actions={can('wfh', 'buat') && <Button variant="ghost" className="!text-brand" onClick={() => nav('/wfh/baru')}>+ Buat Form WFH</Button>}
      />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Hari WFH bulan ini" value={r?.hari_wfh ?? '–'} />
        <Stat label="Disetujui" value={r?.disetujui ?? '–'} />
        <Stat label="Menunggu persetujuan" value={r?.menunggu_persetujuan ?? '–'} />
        <Stat label="Perlu revisi" value={r?.perlu_revisi ?? '–'} />
      </div>
      <Card>
        <h2 className="mb-3 font-semibold">Riwayat laporan</h2>
        <div className="mb-3 flex flex-wrap gap-2">
          <Select className="!w-auto" value={tampil} onChange={(e) => setTampil(e.target.value as typeof tampil)}>
            <option value="saya">Laporan saya</option>
            <option value="persetujuan">Perlu persetujuan saya{perluSaya ? ` (${perluSaya})` : ''}</option>
          </Select>
          <Input type="month" className="!w-auto" value={bulan} onChange={(e) => setBulan(e.target.value)} />
          <Select className="!w-auto" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">Semua status</option>
            {Object.entries(STATUS_WFH).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </Select>
        </div>
        {list.isLoading && <Spinner />}
        {list.isError && <ErrorBox msg={errorMessage(list.error)} />}
        {list.data && rows.length === 0 && <Empty>Belum ada laporan pada periode ini.</Empty>}
        {rows.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-slate-500">
                <tr><th className="px-3 py-2">Tanggal</th><th className="px-3 py-2">Aktivitas</th><th className="px-3 py-2">Persetujuan</th><th className="px-3 py-2">Status</th><th /></tr>
              </thead>
              <tbody>
                {rows.map((x) => (
                  <tr key={x.id} className="border-t">
                    <td className="px-3 py-2">
                      <div className="font-medium">{hariTgl(x.tanggal)}</div>
                      <div className="text-xs text-slate-500">{x.jam_mulai} s.d. {x.jam_selesai}, {jamKerja(x.jam_mulai, x.jam_selesai)}</div>
                      {x.user_id !== me?.id && <div className="text-xs text-brand">{x.nama}</div>}
                    </td>
                    <td className="px-3 py-2">{x.jumlah_aktivitas} aktivitas</td>
                    <td className="px-3 py-2">
                      {(x.persetujuan ?? []).length === 0 ? <span className="text-xs text-slate-400">Belum dikirim</span> : (
                        <div className="space-y-1">
                          {(x.persetujuan ?? []).map((p) => (
                            <div key={p.id} className="text-xs"><span className="font-medium">{p.approver_nama}</span> <span className="text-slate-500">{p.jabatan_approver}</span>{p.status === 'disetujui' && <span className="text-brand"> ✓</span>}</div>
                          ))}
                        </div>
                      )}
                    </td>
                    <td className="px-3 py-2"><Badge tone={x.status}>{STATUS_WFH[x.status] ?? x.status}</Badge></td>
                    <td className="space-x-3 whitespace-nowrap px-3 py-2 text-right">
                      <Link to={`/wfh/${x.id}`} className="text-xs text-brand hover:underline">Lihat</Link>
                      {x.user_id === me?.id && (x.status === 'draft' || x.status === 'perlu_revisi') && (
                        <Link to={`/wfh/${x.id}/edit`} className="text-xs text-brand hover:underline">{x.status === 'draft' ? 'Edit' : 'Revisi'}</Link>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="pt-3 text-xs text-slate-500">Menampilkan {rows.length} laporan. Dokumen bisa diunduh setelah semua persetujuan selesai.</p>
      </Card>
    </div>
  )
}