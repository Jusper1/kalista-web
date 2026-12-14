import { useMemo, useState } from 'react'
import { useQueries, useQuery } from '@tanstack/react-query'
import { errorMessage, get, getList } from '@/lib/api'
import { useAuth } from '@/auth/AuthContext'
import { Avatar, Badge, Button, Card, ErrorBox, Input, Modal, PageHeader, Select, Spinner, Stat } from '@/components/ui'
import { iso, jam, label } from '@/lib/format'
import { AturRole } from './Modules'
import TimAnggota from './TimAnggota'

interface Avail {
  user_id: number
  name: string
  status: string
  keterangan: string | null
  jadwal: { judul: string; jam_mulai: string; jam_selesai: string }[] | null
  sedang_meeting_sampai: string | null
}
interface Kary {
  id: number
  nama_karyawan: string
  jabatan: string | null
  nama_tim: string | null
  user_id: number | null
}

const getAvail = (tanggal: string) => get<{ data: Avail[] }>('/api/events/availability', { tanggal }).then((r) => r.data)

/** Senin–Jumat pada minggu ini. */
function weekDays(): Date[] {
  const now = new Date()
  const mon = new Date(now.getFullYear(), now.getMonth(), now.getDate() - ((now.getDay() + 6) % 7))
  return Array.from({ length: 5 }, (_, i) => new Date(mon.getFullYear(), mon.getMonth(), mon.getDate() + i))
}

const CELL: Record<string, string> = {
  kantor: 'bg-teal-100 text-teal-800',
  wfh: 'bg-amber-100 text-amber-800',
  dinas: 'bg-sky-100 text-sky-800',
  cuti: 'bg-slate-200 text-slate-600',
}
const CELL_LABEL: Record<string, string> = { kantor: 'Kantor', wfh: 'WFH', dinas: 'Site Visit', cuti: 'Cuti' }

const BATAS_TUGAS = 10 // acuan kapasitas tugas aktif per orang untuk batang di kartu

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

function TambahAnggota({ onClose }: { onClose: () => void }) {
  const q = useQuery({
    queryKey: ['karyawan-perlu-role'],
    queryFn: () => getList<Kary & Record<string, unknown>>('/api/karyawan', { status: 'perlu_role', per_page: 100 }),
  })
  const [pick, setPick] = useState<(Kary & Record<string, unknown>) | null>(null)
  if (pick) return <AturRole row={pick} onClose={onClose} />
  return (
    <Modal title="Tambah Anggota" onClose={onClose}>
      <p className="mb-3 text-sm text-slate-500">
        Pilih karyawan (dari HRIS) yang belum punya akun Kalista, lalu tentukan role dan timnya.
      </p>
      {q.isLoading && <Spinner />}
      {q.isError && <ErrorBox msg={errorMessage(q.error)} />}
      {q.data?.data.length === 0 && <p className="text-sm text-slate-500">Semua karyawan aktif sudah punya akun.</p>}
      <div className="max-h-80 divide-y overflow-y-auto">
        {q.data?.data.map((k) => (
          <button key={k.id} onClick={() => setPick(k)} className="flex w-full items-center gap-3 px-2 py-2 text-left hover:bg-slate-50">
            <Avatar nama={k.nama_karyawan} />
            <span>
              <span className="block text-sm font-medium">{k.nama_karyawan}</span>
              <span className="text-xs text-slate-500">{k.jabatan ?? '-'}</span>
            </span>
          </button>
        ))}
      </div>
    </Modal>
  )
}

export default function Tim() {
  const { can } = useAuth()
  const today = iso(new Date())
  const [tim, setTim] = useState('')
  const [status, setStatus] = useState('')
  const [cari, setCari] = useState('')
  const [tambah, setTambah] = useState(false)
  const [detail, setDetail] = useState<number | null>(null)

  const todayQ = useQuery({ queryKey: ['availability', today], queryFn: () => getAvail(today) })
  // Data karyawan hanya untuk jabatan/tim; bila tidak punya akses, kartu tetap tampil tanpa info itu.
  const karyQ = useQuery({
    queryKey: ['karyawan-tim'],
    queryFn: () => getList<Kary>('/api/karyawan', { status: 'aktif', per_page: 100 }),
    retry: false,
  })
    // Jumlah tugas aktif semua anggota dalam satu request.
  const bebanQ = useQuery({
    queryKey: ['tim-beban'],
    queryFn: () => get<{ user_id: number; aktif: number }[]>('/api/tim/beban'),
    retry: false,
  })
  const beban = useMemo(() => new Map((bebanQ.data ?? []).map((b) => [b.user_id, b.aktif])), [bebanQ.data])
  const days = useMemo(weekDays, [])
  const week = useQueries({
    queries: days.map((d) => ({ queryKey: ['availability', iso(d)], queryFn: () => getAvail(iso(d)) })),
  })

  const byUser = useMemo(() => new Map((karyQ.data?.data ?? []).filter((k) => k.user_id).map((k) => [k.user_id!, k])), [karyQ.data])
  const members = (todayQ.data ?? []).map((a) => {
    const k = byUser.get(a.user_id)
    const state = a.sedang_meeting_sampai ? 'meeting' : a.status === 'kantor' ? 'tersedia' : a.status
    return { ...a, jabatan: k?.jabatan ?? null, tim: k?.nama_tim ?? 'Tanpa tim', state }
  })
  const timList = [...new Set(members.map((m) => m.tim))].sort()
  const rows = members.filter(
    (m) => (!tim || m.tim === tim) && (!status || m.state === status) && (!cari || (m.name + (m.jabatan ?? '')).toLowerCase().includes(cari.toLowerCase())),
  )
  const count = (f: (s: string) => boolean) => members.filter((m) => f(m.state)).length

  return (
    <div className="space-y-4">
      <PageHeader
        title="Manajemen Tim"
        subtitle={`Tim IT KUT, ${members.length} anggota`}
        actions={
          can('data_karyawan', 'ubah') && (
            <Button variant="ghost" className="!text-brand" onClick={() => setTambah(true)}>+ Tambah Anggota</Button>
          )
        }
      />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Total Anggota" value={members.length} />
        <Stat label="Tersedia" value={count((s) => s === 'tersedia')} />
        <Stat label="Sedang Meeting / Event" value={count((s) => s === 'meeting')} />
        <Stat label="WFH atau Cuti" value={count((s) => s === 'wfh' || s === 'cuti')} />
      </div>

      <Card>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-semibold">Anggota Tim</h2>
          <div className="flex gap-2">
            <Input className="!w-56" placeholder="Cari nama atau jabatan…" value={cari} onChange={(e) => setCari(e.target.value)} />
            <Select className="!w-auto" value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="">Semua status</option>
              <option value="tersedia">Tersedia</option>
              <option value="meeting">Sedang meeting</option>
              <option value="wfh">WFH</option>
              <option value="dinas">Site visit</option>
              <option value="cuti">Cuti</option>
            </Select>
          </div>
        </div>
        <div className="mb-4 flex flex-wrap gap-2">
          {['', ...timList].map((t) => (
            <button
              key={t || 'semua'}
              onClick={() => setTim(t)}
              className={`rounded-full px-3 py-1 text-xs ${tim === t ? 'bg-brand text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}
            >
              {t || 'Semua'} <span className="opacity-70">{t ? members.filter((m) => m.tim === t).length : members.length}</span>
            </button>
          ))}
        </div>
        {todayQ.isLoading && <Spinner />}
        {todayQ.isError && <ErrorBox msg={errorMessage(todayQ.error)} />}
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          {rows.map((m) => (
            <div key={m.user_id} role="button" tabIndex={0} onClick={() => setDetail(m.user_id)} onKeyDown={(e) => e.key === 'Enter' && setDetail(m.user_id)} className="cursor-pointer rounded-xl border p-3 transition hover:border-brand hover:shadow-sm">
              <div className="flex items-center gap-2">
                <Avatar nama={m.name} />
                <div className="min-w-0">
                  <div className="truncate text-sm font-semibold">{m.name}</div>
                  <div className="truncate text-xs text-slate-500">{m.jabatan ?? '—'}</div>
                </div>
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs">
                <Badge>{m.tim}</Badge>
                {m.state === 'meeting' ? (
                  <Badge tone="dijadwalkan">Sedang meeting</Badge>
                ) : m.state === 'tersedia' ? (
                  <Badge tone="selesai">Tersedia</Badge>
                ) : (
                  <Badge tone="sedang">{CELL_LABEL[m.state] ?? label(m.state)}</Badge>
                )}
              </div>
              <div className="mt-2 text-xs text-slate-500">
                {m.sedang_meeting_sampai
                  ? `Sedang meeting sampai ${jam(m.sedang_meeting_sampai)}`
                  : m.jadwal?.length
                    ? `${jam(m.jadwal[0]!.jam_mulai)} · ${m.jadwal[0]!.judul}`
                    : m.keterangan ?? 'Tidak ada jadwal hari ini'}
              </div>
                            <BebanTugas aktif={beban.get(m.user_id) ?? 0} />
              <div className="mt-3 flex items-center justify-between border-t pt-2 text-xs font-medium text-brand">
                <span>Lihat tugas</span>
                <span aria-hidden>›</span>
              </div>
            </div>
          ))}
        </div>
        {!todayQ.isLoading && rows.length === 0 && <p className="p-6 text-center text-sm text-slate-500">Tidak ada anggota yang cocok.</p>}
      </Card>

      <Card>
        <h2 className="mb-3 font-semibold">Availability Minggu Ini</h2>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-sm">
            <thead>
              <tr className="text-left text-slate-500">
                <th className="px-2 py-2">Anggota</th>
                {days.map((d) => (
                  <th key={iso(d)} className="px-2 py-2 text-center font-medium">
                    {d.toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'short' })}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {members.map((m) => (
                <tr key={m.user_id} className="border-t">
                  <td className="px-2 py-2"><button className="flex items-center gap-2 hover:text-brand hover:underline" onClick={() => setDetail(m.user_id)}><Avatar nama={m.name} />{m.name}</button></td>
                  {week.map((w, i) => {
                    const st = w.data?.find((a) => a.user_id === m.user_id)?.status
                    return (
                      <td key={i} className="px-1 py-1.5 text-center">
                        <span className={`block rounded-md px-2 py-1 text-xs ${st ? CELL[st] ?? 'bg-slate-100' : 'bg-slate-50 text-slate-300'}`}>
                          {st ? CELL_LABEL[st] ?? label(st) : '…'}
                        </span>
                      </td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
      {tambah && <TambahAnggota onClose={() => setTambah(false)} />}
      {detail !== null && <TimAnggota userId={detail} onClose={() => setDetail(null)} />}
    </div>
  )
}