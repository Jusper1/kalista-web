import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { errorMessage, get, getList } from '@/lib/api'
import { useAuth } from '@/auth/AuthContext'
import { Avatar, Badge, Button, ErrorBox, Empty, HeaderIconButton, PageHeader, SearchInput, Select, Spinner, Stat } from '@/components/ui'
import { Icon } from '@/components/icons'
import RowMenu from '@/components/RowMenu'
import TambahAnggotaModal from '@/components/TambahAnggotaModal'
import TugasFormModal from '@/components/TugasFormModal'
import { iso, jam, tglPanjang } from '@/lib/format'
import { BATAS_TUGAS, STATUS_HARI } from '@/lib/jadwal'
import type { Avail } from '@/lib/jadwal'
import TimAnggota from './TimAnggota'

interface Kary {
  id: number
  nama_karyawan: string
  jabatan: string | null
  nama_tim: string | null
  user_id: number | null
}

const STATE_LABEL: Record<string, string> = { tersedia: 'Tersedia', meeting: 'Sedang Meeting', wfh: 'WFH', cuti: 'Cuti', dinas: 'Site Visit' }

const getAvail = (tanggal: string) => get<{ data: Avail[] }>('/api/events/availability', { tanggal }).then((r) => r.data)

function BebanTugas({ aktif }: { aktif: number }) {
  const persen = Math.min(100, (aktif / BATAS_TUGAS) * 100)
  const padat = aktif >= BATAS_TUGAS * 0.8
  return (
    <div className="mt-3">
      <div className="flex items-center justify-between text-xs">
        <span className="text-slate-500">Tugas aktif</span>
        <span className="font-semibold text-slate-800">{aktif} dari {BATAS_TUGAS}</span>
      </div>
      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-100">
        <div className={`h-full rounded-full ${padat ? 'bg-red-500' : 'bg-brand'}`} style={{ width: `${persen}%` }} />
      </div>
    </div>
  )
}

export default function Tim() {
  const { can } = useAuth()
  const nav = useNavigate()
  const qc = useQueryClient()
  const [today] = useState(() => iso(new Date()))
  const [tim, setTim] = useState('')
  const [status, setStatus] = useState('')
  const [cari, setCari] = useState('')
  const [tambah, setTambah] = useState(false)
  const [detail, setDetail] = useState<number | null>(null)
  const [buatUntuk, setBuatUntuk] = useState<number | null>(null)

  const todayQ = useQuery({ queryKey: ['availability', today], queryFn: () => getAvail(today) })
  // Data karyawan hanya untuk jabatan/tim; bila tidak punya akses, kartu tetap tampil tanpa info itu.
  const karyQ = useQuery({
    queryKey: ['karyawan-tim'],
    queryFn: () => getList<Kary>('/api/karyawan', { status: 'aktif', per_page: 100 }),
    retry: false,
  })
  // Jumlah tugas aktif semua anggota dalam satu request.
  const bebanQ = useQuery({ queryKey: ['tim-beban'], queryFn: () => get<{ user_id: number; aktif: number }[]>('/api/tim/beban'), retry: false })
  const beban = useMemo(() => new Map((bebanQ.data ?? []).map((b) => [b.user_id, b.aktif])), [bebanQ.data])

  const byUser = useMemo(() => new Map((karyQ.data?.data ?? []).filter((k) => k.user_id).map((k) => [k.user_id!, k])), [karyQ.data])
  const members = (todayQ.data ?? []).map((a) => {
    const k = byUser.get(a.user_id)
    const state = a.sedang_meeting_sampai ? 'meeting' : a.status === 'kantor' ? 'tersedia' : a.status
    // baris info: meeting berjalan > keterangan > jadwal berikutnya > status hari ini
    const berjalan = a.jadwal?.find((j) => j.jam_selesai.slice(0, 5) === a.sedang_meeting_sampai?.slice(0, 5))
    let info: string
    if (a.sedang_meeting_sampai) info = `${berjalan?.judul ?? 'Meeting'} s.d. ${jam(a.sedang_meeting_sampai)}`
    else if (a.keterangan) info = a.keterangan
    else if (a.status !== 'kantor') info = `${STATUS_HARI[a.status] ?? a.status} hari ini`
    else if (a.jadwal?.length) info = `${jam(a.jadwal[0]!.jam_mulai)} · ${a.jadwal[0]!.judul}`
    else info = 'Tidak ada jadwal hari ini'
    return { ...a, jabatan: k?.jabatan ?? null, tim: k?.nama_tim ?? 'Tanpa tim', state, info }
  })
  const timList = [...new Set(members.map((m) => m.tim))].sort()
  const q = cari.trim().toLowerCase()
  const rows = members.filter((m) => (!tim || m.tim === tim) && (!status || m.state === status) && (!q || `${m.name} ${m.jabatan ?? ''}`.toLowerCase().includes(q)))
  const count = (f: (s: string) => boolean) => members.filter((m) => f(m.state)).length
  const dipilih = members.find((m) => m.user_id === detail)

  const pill = (aktif: boolean) =>
    `inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-[13px] font-medium transition ${aktif ? 'bg-brand text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`

  return (
    <div>
      <PageHeader
        title="Manajemen Tim"
        subtitle={<>Tim IT KUT, {members.length} anggota <span className="mx-1.5 opacity-60">•</span> {tglPanjang()}</>}
        actions={
          <>
            <HeaderIconButton
              icon="refresh"
              label="Segarkan"
              spinning={todayQ.isFetching}
              onClick={() => ['availability', 'tim-beban', 'karyawan-tim'].forEach((k) => qc.invalidateQueries({ queryKey: [k] }))}
            />
            {can('data_karyawan', 'ubah') && (
              <Button variant="light" onClick={() => setTambah(true)}>
                <Icon name="plusCircle" size={16} /> Tambah Anggota
              </Button>
            )}
          </>
        }
      />
      <div className="mb-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat icon="users" label="Total Anggota" value={members.length} />
        <Stat icon="userCheck" label="Tersedia" value={count((s) => s === 'tersedia')} />
        <Stat icon="loader" label="Sedang Meeting / Event" value={count((s) => s === 'meeting')} />
        <Stat icon="home" label="WFH atau Cuti" value={count((s) => s === 'wfh' || s === 'cuti')} />
      </div>

      <section className="rounded-2xl bg-slate-100/70 p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-[15px] font-semibold text-slate-800">Anggota Tim</h2>
          <Select className="!w-auto" value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Filter status">
            <option value="">Semua Status</option>
            <option value="tersedia">Tersedia</option>
            <option value="meeting">Sedang meeting</option>
            <option value="wfh">WFH</option>
            <option value="dinas">Site visit</option>
            <option value="cuti">Cuti</option>
          </Select>
        </div>

        <div className="rounded-xl bg-white p-4 shadow-sm ring-1 ring-slate-200/70">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-2">
              {['', ...timList].map((t) => {
                const n = t ? members.filter((m) => m.tim === t).length : members.length
                const on = tim === t
                return (
                  <button key={t || 'semua'} onClick={() => setTim(t)} className={pill(on)}>
                    {t ? t.replace(/^Tim\s+/i, '') : 'Semua'}
                    <span className={`rounded-full px-1.5 text-[11px] ${on ? 'bg-white/25' : 'bg-white text-slate-500'}`}>{n}</span>
                  </button>
                )
              })}
            </div>
            <SearchInput className="w-64" placeholder="Cari nama atau jabatan…" value={cari} onChange={(e) => setCari(e.target.value)} />
          </div>

          {todayQ.isLoading && <Spinner />}
          {todayQ.isError && <ErrorBox msg={errorMessage(todayQ.error)} />}

          {todayQ.isSuccess && rows.length === 0 && (
            q ? (
              <Empty icon="searchX" title="Anggota tidak ditemukan">
                <span>Tidak ada anggota dengan nama atau jabatan “{cari.trim()}”. Coba kata kunci lain atau hapus filter.</span>
                <div className="mt-4"><Button variant="ghost" onClick={() => { setCari(''); setTim(''); setStatus('') }}>Hapus Pencarian</Button></div>
              </Empty>
            ) : (
              <Empty icon="users" title="Belum ada anggota">Tidak ada anggota yang cocok dengan filter ini.</Empty>
            )
          )}

          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            {rows.map((m) => {
              const aksi = [
                { label: 'Lihat tugas', icon: 'clipboardList' as const, onClick: () => setDetail(m.user_id) },
                ...(can('tugas_saya', 'buat') ? [{ label: `Buat tugas untuk ${m.name.split(/\s+/)[0]}`, icon: 'plusCircle' as const, onClick: () => setBuatUntuk(m.user_id) }] : []),
                { label: 'Lihat jadwal', icon: 'calendarClock' as const, onClick: () => nav('/penjadwalan?view=orang') },
              ]
              return (
                <div
                  key={m.user_id}
                  role="button"
                  tabIndex={0}
                  onClick={() => setDetail(m.user_id)}
                  onKeyDown={(e) => e.key === 'Enter' && setDetail(m.user_id)}
                  className={`cursor-pointer rounded-xl border p-4 transition hover:shadow-sm ${detail === m.user_id ? 'border-brand ring-1 ring-brand' : 'border-slate-200 hover:border-brand/60'}`}
                >
                  <div className="flex items-start gap-3">
                    <Avatar nama={m.name} size="lg" warna />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-semibold text-slate-800">{m.name}</div>
                      <div className="truncate text-xs text-slate-500">{m.jabatan ?? '—'}</div>
                    </div>
                    <RowMenu items={aksi} label={`Aksi ${m.name}`} />
                  </div>
                  <div className="mt-3 flex flex-wrap items-center gap-1.5">
                    <span className="rounded-md border border-slate-200 px-2 py-0.5 text-xs text-slate-600">{m.tim.replace(/^Tim\s+/i, '')}</span>
                    <Badge tone={m.state} dot>{STATE_LABEL[m.state] ?? m.state}</Badge>
                  </div>
                  <div className="mt-3 flex items-center gap-1.5 text-xs text-slate-500">
                    <Icon name={m.state === 'meeting' ? 'clock' : 'mapPin'} size={13} />
                    <span className="truncate">{m.info}</span>
                  </div>
                  <BebanTugas aktif={beban.get(m.user_id) ?? 0} />
                  <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3 text-[13px] font-medium text-brand">
                    <span>Lihat tugas</span>
                    <Icon name="arrowLeft" size={15} className="rotate-180" />
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      </section>

      {tambah && <TambahAnggotaModal onClose={() => setTambah(false)} />}
      {buatUntuk !== null && <TugasFormModal defaultPenerima={[buatUntuk]} onClose={() => setBuatUntuk(null)} />}
      {detail !== null && (
        <TimAnggota
          userId={detail}
          status={dipilih ? { state: dipilih.state, teks: dipilih.state === 'meeting' ? `Sedang meeting sampai ${jam(dipilih.sedang_meeting_sampai)}` : dipilih.info === 'Tidak ada jadwal hari ini' ? STATE_LABEL[dipilih.state] ?? dipilih.state : dipilih.info } : undefined}
          onClose={() => setDetail(null)}
        />
      )}
    </div>
  )
}