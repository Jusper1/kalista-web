import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { download, errorMessage, get } from '@/lib/api'
import { useAuth } from '@/auth/AuthContext'
import { Avatar, Badge, Button, Empty, ErrorBox, HeaderIconButton, PageHeader, SearchInput, Select, Spinner, Stat } from '@/components/ui'
import { Icon } from '@/components/icons'
import { daftarBulan, labelBulan } from '@/lib/bulan'
import { iso, jam, tglPanjang } from '@/lib/format'

export interface MomRow {
  id: number
  event_id: number
  judul_event: string
  tanggal: string
  jam_mulai: string | null
  jam_selesai: string | null
  tempat: string | null
  notulen_id: number
  notulen_nama: string
  status: string
  jumlah_peserta: number
}

const TH = 'px-4 py-3 text-xs font-medium text-slate-500'
const tglHari = (s: string) => {
  const d = new Date(`${s.slice(0, 10)}T00:00`)
  const hari = d.toLocaleDateString('id-ID', { weekday: 'long' })
  return `${hari}, ${d.getDate()} ${d.toLocaleDateString('id-ID', { month: 'short' })} ${d.getFullYear()}`
}

export default function MomList() {
  const nav = useNavigate()
  const qc = useQueryClient()
  const { me, can } = useAuth()
  const bulanList = useMemo(() => daftarBulan(), [])
  const [tampil, setTampil] = useState<'semua' | 'saya'>('semua')
  const [bulan, setBulan] = useState(bulanList[0]!.value)
  const [status, setStatus] = useState('')
  const [q, setQ] = useState('')
  const [err, setErr] = useState('')
  const [bulanIni] = useState(() => iso(new Date()).slice(0, 7))

  const ini = useQuery({ queryKey: ['mom', 'bulan-ini', bulanIni], queryFn: () => get<MomRow[]>('/api/mom', { bulan: bulanIni }) })
  const ringkas = useQuery({ queryKey: ['mom', 'summary'], queryFn: () => get<{ meeting_tanpa_mom: number }>('/api/mom/summary') })
  const list = useQuery({ queryKey: ['mom', 'list', bulan, status, q], queryFn: () => get<MomRow[]>('/api/mom', { bulan, status, q }) })

  const rows = (list.data ?? []).filter((r) => tampil === 'semua' || r.notulen_id === me?.id)
  const final = (ini.data ?? []).filter((r) => r.status === 'final').length
  const draft = (ini.data ?? []).filter((r) => r.status === 'draft').length

  return (
    <div>
      <PageHeader
        title="MoM"
        subtitle={<>Notulen rapat tim IT dan tindak lanjutnya <span className="mx-1.5 opacity-60">•</span> {tglPanjang()}</>}
        actions={
          <>
            <HeaderIconButton icon="refresh" label="Segarkan" spinning={list.isFetching} onClick={() => qc.invalidateQueries({ queryKey: ['mom'] })} />
            {can('mom', 'buat') && (
              <Button variant="light" onClick={() => nav('/mom/baru')}>
                <Icon name="plusCircle" size={16} /> Buat MoM
              </Button>
            )}
          </>
        }
      />
      <div className="mb-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat icon="fileText" label="MoM bulan ini" value={ini.isSuccess ? (ini.data?.length ?? 0) : '–'} />
        <Stat icon="checkCircle" label="Final" value={ini.isSuccess ? final : '–'} />
        <Stat icon="edit" label="Draft" value={ini.isSuccess ? draft : '–'} />
        <Stat icon="listChecks" label="Meeting belum ada MoM" value={ringkas.data?.meeting_tanpa_mom ?? '–'} />
      </div>

      <section className="rounded-2xl bg-slate-100/70 p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-[15px] font-semibold text-slate-800">Daftar MoM</h2>
          <SearchInput className="w-64" placeholder="Cari judul rapat…" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <div className="rounded-xl bg-white p-4 shadow-sm ring-1 ring-slate-200/70">
          <div className="mb-4 grid gap-3 sm:grid-cols-3">
            <label className="block space-y-1.5"><span className="text-xs text-slate-500">Tampilkan</span>
              <Select value={tampil} onChange={(e) => setTampil(e.target.value as 'semua' | 'saya')}>
                <option value="semua">Semua MoM</option><option value="saya">Notulen saya</option>
              </Select>
            </label>
            <label className="block space-y-1.5"><span className="text-xs text-slate-500">Bulan</span>
              <Select value={bulan} onChange={(e) => setBulan(e.target.value)}>
                {bulanList.map((b) => <option key={b.value} value={b.value}>{b.label}</option>)}
              </Select>
            </label>
            <label className="block space-y-1.5"><span className="text-xs text-slate-500">Status</span>
              <Select value={status} onChange={(e) => setStatus(e.target.value)}>
                <option value="">Semua status</option><option value="draft">Draft</option><option value="final">Final</option>
              </Select>
            </label>
          </div>

          {err && <div className="mb-3"><ErrorBox msg={err} /></div>}
          {list.isLoading && <Spinner />}
          {list.isError && <ErrorBox msg={errorMessage(list.error)} />}
          {list.isSuccess && rows.length === 0 && (
            <Empty icon="fileText" title="Belum ada MoM">
              {q || status || tampil === 'saya' ? 'Tidak ada MoM yang cocok dengan filter ini.' : `Belum ada MoM di ${labelBulan(bulan)}.`}
            </Empty>
          )}
          {rows.length > 0 && (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] text-left text-sm">
                <thead>
                  <tr className="bg-slate-50">
                    <th className={`${TH} rounded-l-lg`}>Rapat</th><th className={TH}>Tanggal</th><th className={TH}>Notulis</th>
                    <th className={TH}>Peserta</th><th className={TH}>Status</th><th className={`${TH} rounded-r-lg`}>Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => {
                    const final = r.status === 'final'
                    return (
                      <tr key={r.id} className="cursor-pointer border-t border-slate-100 hover:bg-slate-50/70" onClick={() => nav(`/mom/${r.id}`)}>
                        <td className="px-4 py-3.5">
                          <div className="font-semibold text-slate-800">{r.judul_event}</div>
                          <div className="text-xs text-slate-500">{r.tempat ?? '—'}</div>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3.5">
                          <div className="text-[13px] font-medium text-slate-800">{tglHari(r.tanggal)}</div>
                          <div className="text-xs text-slate-500">{r.jam_mulai ? `${jam(r.jam_mulai)} s.d. ${jam(r.jam_selesai)}` : 'Seharian'}</div>
                        </td>
                        <td className="px-4 py-3.5"><span className="inline-flex items-center gap-2 whitespace-nowrap text-[13px] text-slate-700"><Avatar nama={r.notulen_nama} size="sm" warna />{r.notulen_nama}</span></td>
                        <td className="whitespace-nowrap px-4 py-3.5 text-[13px] text-slate-600">{r.jumlah_peserta} orang</td>
                        <td className="px-4 py-3.5"><Badge tone={final ? 'tersedia' : 'persiapan'} dot>{final ? 'Final' : 'Draft'}</Badge></td>
                        <td className="px-4 py-3.5" onClick={(e) => e.stopPropagation()}>
                          <div className="flex items-center gap-1 text-slate-500">
                            <button className="rounded p-1.5 hover:bg-slate-100 hover:text-brand" aria-label={`Lihat ${r.judul_event}`} onClick={() => nav(`/mom/${r.id}`)}><Icon name="eye" size={17} /></button>
                            {!final && can('mom', 'ubah') && <button className="rounded p-1.5 hover:bg-slate-100 hover:text-brand" aria-label={`Ubah ${r.judul_event}`} onClick={() => nav(`/mom/${r.id}/ubah`)}><Icon name="edit" size={17} /></button>}
                            <button
                              disabled={!final}
                              className="rounded p-1.5 hover:bg-slate-100 hover:text-brand disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:bg-transparent"
                              aria-label={`Unduh ${r.judul_event}`}
                              title={final ? 'Unduh .docx' : 'Bisa diunduh setelah MoM final'}
                              onClick={() => download(`/api/mom/${r.id}/download`, `mom-${r.id}.docx`).catch((e) => setErr(errorMessage(e)))}
                            ><Icon name="download" size={17} /></button>
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
          <p className="px-1 pt-4 text-[13px] text-slate-500">Menampilkan {rows.length} MoM di {labelBulan(bulan)}. Dokumen .docx bisa diunduh setelah MoM final.</p>
        </div>
      </section>
    </div>
  )
}