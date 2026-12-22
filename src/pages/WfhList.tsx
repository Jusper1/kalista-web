import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { errorMessage, get, getList } from '@/lib/api'
import { useAuth } from '@/auth/AuthContext'
import { Badge, Button, Empty, ErrorBox, HeaderIconButton, PageHeader, SearchInput, Select, Spinner, Stat } from '@/components/ui'
import { Icon } from '@/components/icons'
import type { IconName } from '@/components/icons'
import { daftarBulan, labelBulan } from '@/lib/bulan'
import { iso, tglPanjang } from '@/lib/format'
import { STATUS_WFH, hariTgl, jamKerja, peranSingkat, statusWfh } from '@/lib/wfh'
import type { Persetujuan, WfhRow } from '@/lib/wfh'

const TH = 'px-4 py-3 text-xs font-medium text-slate-500'
/** Ikon langkah persetujuan: selesai, giliran sekarang, belum giliran, atau minta revisi. */
function langkah(a: Persetujuan, alur: Persetujuan[]): { icon: IconName; warna: string } {
  if (a.status === 'disetujui') return { icon: 'checkCircle', warna: 'text-emerald-600' }
  if (a.status === 'perlu_revisi') return { icon: 'xCircle', warna: 'text-red-500' }
  const giliran = alur.every((x) => x.urutan >= a.urutan || x.status === 'disetujui')
  return giliran ? { icon: 'clock', warna: 'text-amber-500' } : { icon: 'circleDashed', warna: 'text-slate-300' }
}

export default function WfhList() {
  const nav = useNavigate()
  const qc = useQueryClient()
  const { me, can } = useAuth()
  const bulanList = useMemo(() => daftarBulan(), [])
  const [bulan, setBulan] = useState(() => iso(new Date()).slice(0, 7))
  const [status, setStatus] = useState('')
  const [tampil, setTampil] = useState<'saya' | 'persetujuan'>('saya')
  const [q, setQ] = useState('')

  const ringkas = useQuery({
    queryKey: ['wfh', 'summary', bulan],
    queryFn: () => get<{ ringkasan: { hari_wfh: number; disetujui: number; menunggu_persetujuan: number; perlu_revisi: number } }>('/api/wfh/summary', { bulan }),
  })
  const list = useQuery({ queryKey: ['wfh', 'list', bulan, status], queryFn: () => getList<WfhRow>('/api/wfh', { bulan, status, per_page: 100 }) })

  const semua = list.data?.data ?? []
  const perluSaya = semua.filter((x) => x.user_id !== me?.id && x.status === 'menunggu_persetujuan' && (x.persetujuan ?? []).some((p) => p.approver_id === me?.id && p.status === 'menunggu')).length
  const kata = q.trim().toLowerCase()
  const rows = semua
    .filter((r) => (tampil === 'saya' ? r.user_id === me?.id : r.user_id !== me?.id && (r.persetujuan ?? []).some((p) => p.approver_id === me?.id)))
    .filter((r) => !kata || `${r.nama} ${r.lokasi_kerja ?? ''} ${hariTgl(r.tanggal)}`.toLowerCase().includes(kata))
  const r = ringkas.data?.ringkasan

  return (
    <div>
      <PageHeader
        title="Work From Home"
        subtitle={<>Riwayat laporan WFH dan status persetujuannya <span className="mx-1.5 opacity-60">•</span> {tglPanjang()}</>}
        actions={
          <>
            <HeaderIconButton icon="refresh" label="Segarkan" spinning={list.isFetching} onClick={() => qc.invalidateQueries({ queryKey: ['wfh'] })} />
            {can('wfh', 'buat') && <Button variant="light" onClick={() => nav('/wfh/baru')}><Icon name="plusCircle" size={16} /> Buat Form WFH</Button>}
          </>
        }
      />
      <div className="mb-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat icon="home" label="Hari WFH bulan ini" value={r?.hari_wfh ?? '–'} />
        <Stat icon="checkCircle" label="Disetujui" value={r?.disetujui ?? '–'} />
        <Stat icon="clock" label="Menunggu persetujuan" value={r?.menunggu_persetujuan ?? '–'} />
        <Stat icon="alertCircle" label="Perlu revisi" value={r?.perlu_revisi ?? '–'} />
      </div>

      <section className="rounded-2xl bg-slate-100/70 p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-[15px] font-semibold text-slate-800">Riwayat laporan</h2>
          <SearchInput className="w-64" placeholder="Cari lokasi atau nama…" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <div className="rounded-xl bg-white p-4 shadow-sm ring-1 ring-slate-200/70">
          <div className="mb-4 grid gap-3 sm:grid-cols-3">
            <label className="block space-y-1.5"><span className="text-xs text-slate-500">Tampilkan</span>
              <Select value={tampil} onChange={(e) => setTampil(e.target.value as 'saya' | 'persetujuan')}>
                <option value="saya">Laporan saya</option>
                <option value="persetujuan">Perlu persetujuan saya{perluSaya ? ` (${perluSaya})` : ''}</option>
              </Select>
            </label>
            <label className="block space-y-1.5"><span className="text-xs text-slate-500">Bulan</span>
              <Select value={bulan} onChange={(e) => setBulan(e.target.value)}>{bulanList.map((b) => <option key={b.value} value={b.value}>{b.label}</option>)}</Select>
            </label>
            <label className="block space-y-1.5"><span className="text-xs text-slate-500">Status</span>
              <Select value={status} onChange={(e) => setStatus(e.target.value)}>
                <option value="">Semua status</option>
                {Object.entries(STATUS_WFH).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </Select>
            </label>
          </div>

          {list.isLoading && <Spinner />}
          {list.isError && <ErrorBox msg={errorMessage(list.error)} />}
          {list.isSuccess && rows.length === 0 && (
            <Empty icon="home" title={tampil === 'saya' ? 'Belum ada laporan WFH' : 'Tidak ada laporan yang perlu kamu setujui'}>
              {tampil === 'saya' ? `Belum ada laporan di ${labelBulan(bulan)}.` : 'Laporan dari anggota tim yang menunggu persetujuanmu akan muncul di sini.'}
            </Empty>
          )}
          {rows.length > 0 && (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] text-left text-sm">
                <thead>
                  <tr className="bg-slate-50"><th className={`${TH} rounded-l-lg`}>Tanggal</th><th className={TH}>Aktivitas</th><th className={TH}>Persetujuan</th><th className={TH}>Status</th><th className={`${TH} rounded-r-lg`}>Aksi</th></tr>
                </thead>
                <tbody>
                  {rows.map((x) => {
                    const st = statusWfh(x)
                    const alur = x.persetujuan ?? []
                    return (
                      <tr key={x.id} className="cursor-pointer border-t border-slate-100 hover:bg-slate-50/70" onClick={() => nav(`/wfh/${x.id}`)}>
                        <td className="whitespace-nowrap px-4 py-3.5">
                          <div className="font-semibold text-slate-800">{hariTgl(x.tanggal)}</div>
                          <div className="text-xs text-slate-500">{x.user_id !== me?.id && <>{x.nama} · </>}{x.jam_mulai} s.d. {x.jam_selesai}, {jamKerja(x.jam_mulai, x.jam_selesai)}</div>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3.5 text-[13px] text-slate-600">{x.jumlah_aktivitas} aktivitas</td>
                        <td className="px-4 py-3.5">
                          {alur.length === 0 ? <span className="text-xs text-slate-400">Belum dikirim</span> : (
                            <ul className="space-y-1">
                              {alur.map((a) => {
                                const l = langkah(a, alur)
                                return (
                                  <li key={a.id} className="flex items-center gap-2 whitespace-nowrap text-[13px]">
                                    <Icon name={l.icon} size={15} className={l.warna} />
                                    <span className="font-medium text-slate-800">{a.approver_nama}</span>
                                    <span className="text-xs text-slate-500">{peranSingkat(a.jabatan_approver)}</span>
                                  </li>
                                )
                              })}
                            </ul>
                          )}
                        </td>
                        <td className="px-4 py-3.5"><Badge tone={st.tone} dot>{st.label}</Badge></td>
                        <td className="px-4 py-3.5" onClick={(e) => e.stopPropagation()}>
                          <div className="flex items-center gap-1 text-slate-500">
                            <button className="rounded p-1.5 hover:bg-slate-100 hover:text-brand" aria-label={`Lihat laporan ${x.tanggal}`} onClick={() => nav(`/wfh/${x.id}`)}><Icon name="eye" size={17} /></button>
                            <button
                              disabled={x.status !== 'disetujui'}
                              className="rounded p-1.5 hover:bg-slate-100 hover:text-brand disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:bg-transparent"
                              aria-label={`Unduh laporan ${x.tanggal}`}
                              title={x.status === 'disetujui' ? 'Unduh PDF' : 'Bisa diunduh setelah semua persetujuan selesai'}
                              onClick={() => nav(`/wfh/${x.id}?cetak=1`)}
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
          <p className="px-1 pt-4 text-[13px] text-slate-500">Menampilkan {rows.length} laporan di {labelBulan(bulan)}. Dokumen bisa diunduh setelah semua persetujuan selesai.</p>
        </div>
      </section>
    </div>
  )
}