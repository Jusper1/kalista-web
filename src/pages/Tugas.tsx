import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { download, errorMessage, get, getList, send } from '@/lib/api'
import { useAuth } from '@/auth/AuthContext'
import {
  Avatar, Badge, Button, Empty, ErrorBox, HeaderIconButton, Input, PageHeader, Pagination, SearchInput, Select, Spinner, Stat,
} from '@/components/ui'
import { Icon } from '@/components/icons'
import RowMenu from '@/components/RowMenu'
import TaskEditModal from '@/components/TaskEditModal'
import TugasFormModal from '@/components/TugasFormModal'
import TugasUpdateModal from '@/components/TugasUpdateModal'
import { iso, namaBulan, tgl, tglPanjang, tglSingkat } from '@/lib/format'
import { JENIS_LABEL, PRIORITAS_LABEL, STATUS_LABEL, ketepatanTeks } from '@/lib/tugas'
import type { Tugas } from '@/lib/tugas'

const PER_HALAMAN = 7
const PER_HALAMAN_SELESAI = 8

function useSubtitle(ekstra: string) {
  const { me } = useAuth()
  const siapa = [me?.name, me?.jabatan].filter(Boolean).join(', ')
  return (
    <>
      {ekstra && <>{ekstra} <span className="mx-1.5 opacity-60">•</span></>}
      {siapa && <>{siapa} <span className="mx-1.5 opacity-60">•</span></>}
      {tglPanjang()}
    </>
  )
}

/** Sel "Diberikan oleh": avatar inisial + nama. */
function Orang({ nama, saya, namaSaya }: { nama: string; saya: boolean; namaSaya: string }) {
  return (
    <span className="inline-flex items-center gap-2">
      <Avatar nama={saya ? namaSaya : nama} size="sm" />
      <span className="text-[13px] text-slate-700">{saya ? 'Saya sendiri' : nama}</span>
    </span>
  )
}

const TH = 'px-4 py-3 text-xs font-medium text-slate-500'

// ───────────────────────── Tugas Saya ─────────────────────────

type ModalState = { t: 'buat' } | { t: 'update'; id: number } | { t: 'ubah'; id: number } | null

export default function TugasSaya() {
  const { can, me } = useAuth()
  const qc = useQueryClient()
  const [sp] = useSearchParams()
  const qUrl = sp.get('q') ?? ''
  const [page, setPage] = useState(1)
  const [peran, setPeran] = useState<'penerima' | 'pemberi'>('penerima')
  const [q, setQ] = useState(qUrl)
  const [status, setStatus] = useState('')
  const [prioritas, setPrioritas] = useState('')
  const [urut, setUrut] = useState('deadline_asc')
  const [modal, setModal] = useState<ModalState>(null)
  const subtitle = useSubtitle('')

  // pencarian global di top bar (?q=) mengisi kolom cari halaman ini
  const [qUrlLama, setQUrlLama] = useState(qUrl)
  if (qUrl !== qUrlLama) {
    setQUrlLama(qUrl)
    setQ(qUrl)
    setPage(1)
  }

  const ringkas = useQuery({
    queryKey: ['tugas', 'ringkasan'],
    queryFn: () => get<{ aktif: number; sedang_dikerjakan: number; jatuh_tempo_minggu_ini: number; terlambat: number }>('/api/tugas/ringkasan'),
  })
  const list = useQuery({
    queryKey: ['tugas', 'list', { page, peran, q, status, prioritas, urut }],
    queryFn: () => getList<Tugas>('/api/tugas', { page, per_page: PER_HALAMAN, peran, q, status, prioritas, urut }),
    placeholderData: keepPreviousData,
  })
  const hapus = useMutation({
    mutationFn: (id: number) => send('delete', `/api/tugas/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['tugas'] }),
    onError: (e) => alert(errorMessage(e)),
  })
  const reset = () => setPage(1)
  const segarkan = () => qc.invalidateQueries({ queryKey: ['tugas'] })
  const bisaUbah = can('tugas_saya', 'ubah')
  const r = ringkas.data
  const adaFilter = !!(q || status || prioritas)
  const data = list.data?.data ?? []

  const seg = (aktif: boolean) =>
    `rounded-md px-3 py-1.5 text-[13px] font-medium transition ${aktif ? 'bg-white text-brand shadow-sm' : 'text-slate-500 hover:text-slate-700'}`

  return (
    <div>
      <PageHeader
        title="Tugas Saya"
        subtitle={subtitle}
        actions={
          <>
            <HeaderIconButton icon="refresh" label="Segarkan" onClick={segarkan} spinning={list.isFetching || ringkas.isFetching} />
            {can('tugas_saya', 'buat') && (
              <Button variant="light" onClick={() => setModal({ t: 'buat' })}>
                <Icon name="plusCircle" size={16} /> Buat Tugas
              </Button>
            )}
          </>
        }
      />
      <div className="mb-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat icon="clipboardList" label="Tugas Aktif" value={r?.aktif ?? '–'} />
        <Stat icon="loader" label="Sedang Dikerjakan" value={r?.sedang_dikerjakan ?? '–'} />
        <Stat icon="calendarDays" label="Jatuh Tempo Minggu Ini" value={r?.jatuh_tempo_minggu_ini ?? '–'} />
        <Stat icon="alertCircle" label="Terlambat" value={r?.terlambat ?? '–'} />
      </div>

      <section className="rounded-2xl bg-slate-100/70 p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-[15px] font-semibold text-slate-800">Daftar Tugas</h2>
          <div className="inline-flex rounded-lg bg-slate-200/70 p-1">
            <button className={seg(peran === 'penerima')} onClick={() => { setPeran('penerima'); reset() }}>Untuk saya</button>
            <button className={seg(peran === 'pemberi')} onClick={() => { setPeran('pemberi'); reset() }}>Diberikan oleh saya</button>
          </div>
        </div>

        <div className="rounded-xl bg-white p-4 shadow-sm ring-1 ring-slate-200/70">
          <div className="mb-4 flex flex-wrap items-center gap-2.5">
            <SearchInput className="min-w-52 flex-1" placeholder="Cari judul tugas..." value={q} onChange={(e) => { setQ(e.target.value); reset() }} />
            <Select className="!w-auto" value={status} onChange={(e) => { setStatus(e.target.value); reset() }}>
              <option value="">Semua status</option>
              <option value="belum_mulai">Belum mulai</option>
              <option value="dikerjakan">Dikerjakan</option>
              <option value="terlambat">Terlambat</option>
            </Select>
            <Select className="!w-auto" value={prioritas} onChange={(e) => { setPrioritas(e.target.value); reset() }}>
              <option value="">Semua prioritas</option>
              <option value="tinggi">Tinggi</option>
              <option value="sedang">Sedang</option>
              <option value="rendah">Rendah</option>
            </Select>
            <Select className="!w-auto" value={urut} onChange={(e) => { setUrut(e.target.value); reset() }}>
              <option value="deadline_asc">Urutkan: Deadline terdekat</option>
              <option value="deadline_desc">Urutkan: Deadline terjauh</option>
              <option value="prioritas">Urutkan: Prioritas</option>
              <option value="terbaru">Urutkan: Terbaru</option>
            </Select>
          </div>

          {list.isLoading && <Spinner />}
          {list.isError && <ErrorBox msg={errorMessage(list.error)} />}
          {list.data && data.length === 0 && (
            adaFilter ? (
              <Empty icon="search" title="Tidak ada tugas yang cocok">Coba ubah kata kunci atau filter yang dipakai.</Empty>
            ) : peran === 'pemberi' ? (
              <Empty icon="clipboardList" title="Belum ada tugas yang kamu berikan">Tugas yang kamu berikan ke anggota tim akan muncul di sini.</Empty>
            ) : (
              <Empty icon="clipboardList" title="Belum ada tugas untuk kamu">
                Tugas yang di-assign ke kamu, termasuk dari meeting dan request, akan muncul di sini.
              </Empty>
            )
          )}
          {data.length > 0 && (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] text-left text-sm">
                <thead>
                  <tr className="bg-slate-50">
                    <th className={`${TH} rounded-l-lg`}>Tugas</th>
                    <th className={TH}>Jenis</th>
                    <th className={TH}>Diberikan Oleh</th>
                    <th className={TH}>Prioritas</th>
                    <th className={TH}>Deadline</th>
                    <th className={TH}>Status</th>
                    <th className={`${TH} w-12 rounded-r-lg`} />
                  </tr>
                </thead>
                <tbody>
                  {data.map((t) => {
                    const kelola = t.diberikan_oleh_saya || can('tugas_saya', 'hapus')
                    const aksi = [
                      { label: 'Update status', icon: 'play' as const, onClick: () => setModal({ t: 'update', id: t.id }) },
                      ...(kelola ? [
                        { label: 'Ubah tugas', icon: 'edit' as const, onClick: () => setModal({ t: 'ubah', id: t.id }) },
                        { label: 'Hapus', icon: 'trash' as const, danger: true, onClick: () => confirm('Hapus tugas ini?') && hapus.mutate(t.id) },
                      ] : []),
                    ]
                    const st = t.terlambat ? 'terlambat' : t.status
                    return (
                      <tr
                        key={t.id}
                        onClick={bisaUbah ? () => setModal({ t: 'update', id: t.id }) : undefined}
                        className={`border-t border-slate-100 ${bisaUbah ? 'cursor-pointer hover:bg-slate-50/70' : ''}`}
                      >
                        <td className="px-4 py-3.5">
                          <div className="font-medium text-slate-800">{t.judul}</div>
                          <div className="text-xs text-slate-500">{t.proyek_nama ?? '—'}</div>
                        </td>
                        <td className="px-4 py-3.5"><Badge tone={t.jenis_tugas} dot>{JENIS_LABEL[t.jenis_tugas] ?? t.jenis_tugas}</Badge></td>
                        <td className="px-4 py-3.5"><Orang nama={t.diberikan_oleh_nama} saya={t.diberikan_oleh_saya} namaSaya={me?.name ?? '?'} /></td>
                        <td className="px-4 py-3.5"><Badge tone={t.prioritas} dot>{PRIORITAS_LABEL[t.prioritas] ?? t.prioritas}</Badge></td>
                        <td className="whitespace-nowrap px-4 py-3.5 text-[13px] text-slate-700">{tgl(t.deadline)}</td>
                        <td className="px-4 py-3.5"><Badge tone={st} dot>{STATUS_LABEL[st] ?? st}</Badge></td>
                        <td className="px-2 py-3.5 text-right">{bisaUbah && <RowMenu items={aksi} />}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
          <Pagination meta={list.data?.meta} onPage={setPage} unit="tugas aktif" />
        </div>
      </section>

      {modal?.t === 'buat' && <TugasFormModal onClose={() => setModal(null)} />}
      {modal?.t === 'update' && <TugasUpdateModal taskId={modal.id} onClose={() => setModal(null)} />}
      {modal?.t === 'ubah' && <TaskEditModal taskId={modal.id} onClose={() => setModal(null)} />}
    </div>
  )
}

// ───────────────────────── Tugas Selesai ─────────────────────────

/** 12 bulan terakhir (termasuk bulan ini) untuk dropdown "Bulan". */
function daftarBulan() {
  const now = new Date()
  return Array.from({ length: 12 }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1)
    return { value: iso(d).slice(0, 7), label: `${namaBulan(d.getMonth())} ${d.getFullYear()}`, dari: iso(d), sampai: iso(new Date(d.getFullYear(), d.getMonth() + 1, 0)) }
  })
}

export function TugasSelesai() {
  const { me } = useAuth()
  const nav = useNavigate()
  const qc = useQueryClient()
  const bulanList = daftarBulan()
  const [dari, setDari] = useState(bulanList[0]!.dari)
  const [sampai, setSampai] = useState(bulanList[0]!.sampai)
  const [jenis, setJenis] = useState('')
  const [q, setQ] = useState('')
  const [urut, setUrut] = useState('terbaru')
  const [page, setPage] = useState(1)
  const [unduh, setUnduh] = useState(false)
  const subtitle = useSubtitle('Riwayat tugas yang sudah kamu selesaikan')
  const params = { dari, sampai, jenis, urut, q }

  const ringkas = useQuery({
    queryKey: ['tugas-selesai', 'ringkasan', dari, sampai, jenis],
    queryFn: () => get<{ total: number; bug_fixing: number; development: number; tepat_waktu: number }>('/api/tugas/selesai/ringkasan', { dari, sampai, jenis }),
  })
  const list = useQuery({
    queryKey: ['tugas-selesai', 'list', page, params],
    queryFn: () => getList<Tugas>('/api/tugas/selesai', { page, per_page: PER_HALAMAN_SELESAI, ...params }),
    placeholderData: keepPreviousData,
  })
  const r = ringkas.data
  const data = list.data?.data ?? []
  const reset = <T,>(set: (v: T) => void) => (v: T) => { set(v); setPage(1) }

  // dropdown Bulan menyala hanya bila rentang tanggal persis satu bulan penuh
  const bulanAktif = bulanList.find((b) => b.dari === dari && b.sampai === sampai)
  const periodeTeks = bulanAktif ? `di ${bulanAktif.label}` : 'pada periode ini'

  const unduhLaporan = async () => {
    setUnduh(true)
    try {
      const qs = new URLSearchParams(Object.entries({ dari, sampai, jenis, urut }).filter(([, v]) => v)).toString()
      await download(`/api/tugas/selesai/laporan?${qs}`, 'laporan-tugas-selesai.csv')
    } catch (e) {
      alert(errorMessage(e))
    } finally {
      setUnduh(false)
    }
  }

  return (
    <div>
      <PageHeader
        title="Tugas Selesai"
        subtitle={subtitle}
        actions={
          <>
            <HeaderIconButton icon="refresh" label="Segarkan" onClick={() => qc.invalidateQueries({ queryKey: ['tugas-selesai'] })} spinning={list.isFetching || ringkas.isFetching} />
            <Button variant="light" disabled={unduh} onClick={unduhLaporan}>
              <Icon name="downloadCircle" size={16} /> {unduh ? 'Menyiapkan…' : 'Unduh laporan'}
            </Button>
          </>
        }
      />
      <div className="mb-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat icon="checkCircle" label="Total Selesai" value={r?.total ?? '–'} />
        <Stat icon="bug" label="Bug Fixing" value={r?.bug_fixing ?? '–'} />
        <Stat icon="code" label="Development" value={r?.development ?? '–'} />
        <Stat icon="clock" label="Tepat Waktu" value={r ? `${r.tepat_waktu} dari ${r.total}` : '–'} />
      </div>

      <section className="rounded-2xl bg-slate-100/70 p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-[15px] font-semibold text-slate-800">Tugas selesai</h2>
          <SearchInput className="w-64" placeholder="Cari judul tugas..." value={q} onChange={(e) => reset(setQ)(e.target.value)} />
        </div>

        <div className="rounded-xl bg-white p-4 shadow-sm ring-1 ring-slate-200/70">
          <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <label className="block space-y-1.5">
              <span className="text-xs text-slate-500">Dari tanggal</span>
              <Input type="date" value={dari} max={sampai} onChange={(e) => reset(setDari)(e.target.value)} />
            </label>
            <label className="block space-y-1.5">
              <span className="text-xs text-slate-500">Sampai tanggal</span>
              <Input type="date" value={sampai} min={dari} onChange={(e) => reset(setSampai)(e.target.value)} />
            </label>
            <label className="block space-y-1.5">
              <span className="text-xs text-slate-500">Bulan</span>
              <Select
                value={bulanAktif?.value ?? ''}
                onChange={(e) => {
                  const b = bulanList.find((x) => x.value === e.target.value)
                  if (b) { setDari(b.dari); setSampai(b.sampai); setPage(1) }
                }}
              >
                {!bulanAktif && <option value="">Rentang kustom</option>}
                {bulanList.map((b) => <option key={b.value} value={b.value}>{b.label}</option>)}
              </Select>
            </label>
            <label className="block space-y-1.5">
              <span className="text-xs text-slate-500">Jenis tugas</span>
              <Select value={jenis} onChange={(e) => reset(setJenis)(e.target.value)}>
                <option value="">Semua jenis</option>
                {Object.entries(JENIS_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </Select>
            </label>
          </div>

          {list.isLoading && <Spinner />}
          {list.isError && <ErrorBox msg={errorMessage(list.error)} />}
          {list.data && data.length === 0 && (
            <Empty icon="checkCircle" title="Belum ada tugas selesai">
              {q ? 'Tidak ada tugas selesai yang cocok dengan pencarian.' : 'Belum ada tugas selesai pada periode ini.'}
            </Empty>
          )}
          {data.length > 0 && (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] text-left text-sm">
                <thead>
                  <tr className="bg-slate-50">
                    <th className={`${TH} rounded-l-lg`}>Tugas</th>
                    <th className={TH}>Jenis</th>
                    <th className={TH}>Diberikan oleh</th>
                    <th className={TH}>Deadline</th>
                    <th className={TH}>
                      <button
                        className="inline-flex items-center gap-1 hover:text-slate-800"
                        onClick={() => reset(setUrut)(urut === 'terbaru' ? 'terlama' : 'terbaru')}
                        title="Ubah urutan"
                      >
                        Selesai <Icon name="chevronDown" size={13} className={urut === 'terlama' ? 'rotate-180' : ''} />
                      </button>
                    </th>
                    <th className={`${TH} rounded-r-lg`}>Ketepatan</th>
                  </tr>
                </thead>
                <tbody>
                  {data.map((t) => {
                    const k = ketepatanTeks(t.ketepatan)
                    return (
                      <tr key={t.id} onClick={() => nav(`/tugas-selesai/${t.id}`)} className="cursor-pointer border-t border-slate-100 hover:bg-slate-50/70">
                        <td className="px-4 py-3.5">
                          <div className="font-medium text-slate-800">{t.judul}</div>
                          <div className="text-xs text-slate-500">{t.proyek_nama ?? 'Tanpa proyek'}</div>
                        </td>
                        <td className="px-4 py-3.5"><Badge tone={t.jenis_tugas} dot>{JENIS_LABEL[t.jenis_tugas] ?? t.jenis_tugas}</Badge></td>
                        <td className="px-4 py-3.5"><Orang nama={t.diberikan_oleh_nama} saya={t.diberikan_oleh_saya} namaSaya={me?.name ?? '?'} /></td>
                        <td className="whitespace-nowrap px-4 py-3.5 text-[13px] text-slate-600">{tglSingkat(t.deadline)}</td>
                        <td className="whitespace-nowrap px-4 py-3.5 text-[13px] text-slate-600">{tglSingkat(t.tanggal_selesai)}</td>
                        <td className="px-4 py-3.5">{k && <Badge tone={k.tone} dot>{k.text}</Badge>}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
          <Pagination meta={list.data?.meta} onPage={setPage} unit={`tugas selesai ${periodeTeks}`} />
        </div>
      </section>
    </div>
  )
}