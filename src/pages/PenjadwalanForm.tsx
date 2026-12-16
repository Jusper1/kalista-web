import { useMemo, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { errorMessage, get, getList, send } from '@/lib/api'
import { useAuth } from '@/auth/AuthContext'
import { useOptions } from '@/api/options'
import { Avatar, Button, ErrorBox, Field, HeaderIconButton, Input, Notice, PageHeader, Select, Spinner, Textarea, Toggle } from '@/components/ui'
import { Icon } from '@/components/icons'
import { useClickOutside } from '@/components/useClickOutside'
import { iso, jam, tglPanjang } from '@/lib/format'
import { OPSI_JAM, kategoriEvent, menitDari } from '@/lib/jadwal'
import type { EventItem, JenisEvent } from '@/lib/jadwal'

interface Bentrok {
  peserta: { user_id: number; bentrok: boolean; jadwal_bentrok: string[] | null }[]
  jumlah_bentrok: number
}
type Peran = 'penyelenggara' | 'wajib' | 'opsional'
const PERAN_LABEL: Record<Peran, string> = { penyelenggara: 'Penyelenggara', wajib: 'Peserta Wajib', opsional: 'Opsional' }
const PENGINGAT = [
  { v: '0', t: 'Saat acara dimulai' },
  { v: '15', t: '15 menit sebelumnya' },
  { v: '30', t: '30 menit sebelumnya' },
  { v: '60', t: '1 jam sebelumnya' },
  { v: '1440', t: '1 hari sebelumnya' },
]

function Langkah({ n, judul, sub }: { n: number; judul: string; sub?: string }) {
  return (
    <div className="mb-4 flex items-start gap-3">
      <span className="mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#d6efec] text-xs font-semibold text-brand">{n}</span>
      <div>
        <h3 className="text-[15px] font-semibold text-slate-800">{judul}</h3>
        {sub && <p className="text-xs text-slate-500">{sub}</p>}
      </div>
    </div>
  )
}

function Segmen({ value, onChange, opsi }: { value: string; onChange: (v: string) => void; opsi: { v: string; t: string }[] }) {
  return (
    <div className="grid rounded-lg bg-slate-100 p-1" style={{ gridTemplateColumns: `repeat(${opsi.length}, 1fr)` }}>
      {opsi.map((o) => (
        <button
          key={o.v}
          type="button"
          onClick={() => onChange(o.v)}
          className={`rounded-md py-2 text-[13px] font-medium transition ${value === o.v ? 'bg-white text-brand shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
        >
          {o.t}
        </button>
      ))}
    </div>
  )
}

/** Halaman Buat / Ubah Event: 5 langkah di kiri, pratinjau kalender di kanan. */
export default function PenjadwalanForm() {
  const { id } = useParams()
  const edit = !!id
  const nav = useNavigate()
  const qc = useQueryClient()
  const [sp] = useSearchParams()
  const { me } = useAuth()

  const detail = useQuery({ queryKey: ['event', id], queryFn: () => get<EventItem>(`/api/events/${id}`), enabled: edit })
  if (edit && detail.isLoading) return <Spinner />
  if (edit && detail.isError) return <ErrorBox msg={errorMessage(detail.error)} />
  return <Form key={id ?? 'baru'} ev={detail.data} defaultTanggal={sp.get('tanggal')} onDone={() => { qc.invalidateQueries({ queryKey: ['events'] }); qc.invalidateQueries({ queryKey: ['event'] }); nav('/penjadwalan') }} meId={me?.id ?? 0} />
}

function Form({ ev, defaultTanggal, onDone, meId }: { ev?: EventItem; defaultTanggal: string | null; onDone: () => void; meId: number }) {
  const nav = useNavigate()
  const jenisQ = useOptions<JenisEvent>('jenis-event')
  const lokasi = useOptions('lokasi')
  const proyek = useOptions('proyek')
  const tim = useOptions('tim')
  const users = useOptions('users')
  const jumlahTim = tim.data?.length ?? 0

  // jumlah anggota & jabatan bersifat pelengkap: bila tak punya akses, kartu/daftar tetap tampil tanpa info itu.
  const timDetail = useQuery({ queryKey: ['tim-list'], queryFn: () => get<{ id: number; jumlah_anggota: number }[]>('/api/tim'), retry: false })
  const kary = useQuery({
    queryKey: ['karyawan-jabatan'],
    queryFn: () => getList<{ user_id: number | null; jabatan: string | null }>('/api/karyawan', { status: 'aktif', per_page: 100 }),
    retry: false,
  })
  const jabatan = useMemo(() => new Map((kary.data?.data ?? []).filter((k) => k.user_id).map((k) => [k.user_id!, k.jabatan])), [kary.data])

  const [f, setF] = useState(() => ({
    judul: ev?.judul ?? '',
    jenis_event_id: ev ? String(ev.jenis_event_id) : '',
    deskripsi: ev?.deskripsi ?? '',
    tanggal: ev?.tanggal.slice(0, 10) ?? defaultTanggal ?? iso(new Date()),
    jam_mulai: ev?.jam_mulai?.slice(0, 5) ?? '09:00',
    jam_selesai: ev?.jam_selesai?.slice(0, 5) ?? '10:00',
    mode: ev?.mode_pelaksanaan ?? 'offline',
    lokasi_id: ev?.lokasi_id ? String(ev.lokasi_id) : '',
    link_online: ev?.link_online ?? '',
    proyek_id: ev?.proyek_id ? String(ev.proyek_id) : '',
    ulang: ev?.aturan_ulang && ev.aturan_ulang !== 'tidak_berulang' ? ev.aturan_ulang : 'mingguan',
    pengingat: String(ev?.pengingat_menit ?? 30),
  }))
  const [berulang, setBerulang] = useState(!!ev && ev.aturan_ulang !== 'tidak_berulang')
  const [kirimEmail, setKirimEmail] = useState(ev?.kirim_email_pengingat ?? true)
  const [timIds, setTimIds] = useState<number[]>((ev?.teams ?? []).map((t) => t.id))
  const [peserta, setPeserta] = useState<{ id: number; peran: Peran }[]>(
    ev ? (ev.participants ?? []).map((p) => ({ id: p.id, peran: p.peran as Peran })) : [{ id: meId, peran: 'penyelenggara' }],
  )
  const [cari, setCari] = useState('')
  const [bukaCari, setBukaCari] = useState(false)
  const [err, setErr] = useState('')
  const boxCari = useRef<HTMLDivElement>(null)
  useClickOutside(boxCari, bukaCari, () => setBukaCari(false))

  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setF((p) => ({ ...p, [k]: e.target.value }))
  const jenis = jenisQ.data?.find((j) => String(j.id) === f.jenis_event_id)
  const seharian = !!jenis?.seharian
  const waktuOk = seharian || (f.jam_mulai && f.jam_selesai && f.jam_mulai < f.jam_selesai)
  const opsiJam = (v: string) => (OPSI_JAM.includes(v) ? OPSI_JAM : [...OPSI_JAM, v].sort())

  const pilihJenis = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const j = jenisQ.data?.find((x) => String(x.id) === e.target.value)
    setF((p) => {
      const n = { ...p, jenis_event_id: e.target.value }
      if (j?.durasi_bawaan && !j.seharian && p.jam_mulai) {
        const m = (menitDari(p.jam_mulai) ?? 0) + j.durasi_bawaan
        const t = `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`
        if (t > p.jam_mulai) n.jam_selesai = t
      }
      return n
    })
  }

  // Kategori Tim = pintasan untuk memilih tim terdampak.
  const semuaId = (tim.data ?? []).map((t) => t.id)
  const kategori = jumlahTim > 0 && timIds.length === jumlahTim ? 'all' : timIds.length === 1 ? String(timIds[0]) : 'kustom'
  const ubahKategori = (v: string) => setTimIds(v === 'all' ? semuaId : v === 'kustom' || v === '' ? timIds : [Number(v)])
  const toggleTim = (tid: number) => setTimIds((p) => (p.includes(tid) ? p.filter((x) => x !== tid) : [...p, tid]))

  const idPeserta = peserta.map((p) => p.id)
  const bentrokQ = useQuery({
    queryKey: ['cek-bentrok', f.tanggal, f.jam_mulai, f.jam_selesai, idPeserta.join(','), ev?.id],
    queryFn: () =>
      send<Bentrok>('post', '/api/events/check-conflicts', {
        tanggal: f.tanggal, jam_mulai: f.jam_mulai, jam_selesai: f.jam_selesai, user_ids: idPeserta, exclude_event_id: ev?.id ?? 0,
      }),
    enabled: idPeserta.length > 0 && !seharian && !!waktuOk && !!f.tanggal,
    retry: false,
  })
  const bentrok = useMemo(() => new Map((bentrokQ.data?.peserta ?? []).filter((p) => p.bentrok).map((p) => [p.user_id, p.jadwal_bentrok?.[0] ?? 'Jadwal lain'])), [bentrokQ.data])

  // Pratinjau: event lain pada tanggal yang sama + event mendatang.
  const hariQ = useQuery({ queryKey: ['events', f.tanggal, f.tanggal, ''], queryFn: () => get<EventItem[]>('/api/events', { dari: f.tanggal, sampai: f.tanggal }), enabled: !!f.tanggal })
  const [{ hariIni, depan }] = useState(() => ({ hariIni: iso(new Date()), depan: iso(new Date(Date.now() + 21 * 86_400_000)) }))
  const mendatangQ = useQuery({ queryKey: ['events', hariIni, depan, ''], queryFn: () => get<EventItem[]>('/api/events', { dari: hariIni, sampai: depan }) })
  const mendatang = (mendatangQ.data ?? []).filter((e) => e.status === 'dijadwalkan' && e.id !== ev?.id).slice(0, 4)
  const lain = (hariQ.data ?? []).filter((e) => e.id !== ev?.id && e.status !== 'dibatalkan' && e.jam_mulai)

  const simpan = useMutation({
    mutationFn: () => {
      const body = {
        judul: f.judul.trim(),
        jenis_event_id: Number(f.jenis_event_id),
        deskripsi: f.deskripsi.trim() || null,
        tanggal: f.tanggal,
        jam_mulai: seharian ? null : f.jam_mulai,
        jam_selesai: seharian ? null : f.jam_selesai,
        aturan_ulang: berulang ? f.ulang : 'tidak_berulang',
        mode_pelaksanaan: f.mode,
        lokasi_id: f.mode !== 'online' && f.lokasi_id ? Number(f.lokasi_id) : null,
        link_online: f.mode !== 'offline' ? f.link_online.trim() || null : null,
        proyek_id: f.proyek_id ? Number(f.proyek_id) : null,
        tim_ids: timIds,
        peserta: peserta.map((p) => ({ user_id: p.id, peran: p.peran })),
        pengingat_menit: Number(f.pengingat),
        kirim_email_pengingat: kirimEmail,
      }
      return ev ? send('put', `/api/events/${ev.id}`, body) : send('post', '/api/events', body)
    },
    onSuccess: onDone,
    onError: (e) => setErr(errorMessage(e)),
  })
  const submit = (e: FormEvent) => {
    e.preventDefault()
    setErr('')
    if (!waktuOk) return setErr('Jam selesai harus setelah jam mulai')
    if (f.mode !== 'online' && !f.lokasi_id) return setErr('Pilih lokasi untuk event offline atau hybrid')
    if (f.mode !== 'offline' && !f.link_online.trim()) return setErr('Isi link meeting untuk event online atau hybrid')
    simpan.mutate()
  }

  const kandidat = (users.data ?? []).filter((u) => !idPeserta.includes(u.id) && String(u.name).toLowerCase().includes(cari.trim().toLowerCase())).slice(0, 8)
  const tambahPeserta = (uid: number) => {
    setPeserta((p) => [...p, { id: uid, peran: 'wajib' }])
    setCari('')
  }
  const namaUser = (uid: number) => String(users.data?.find((u) => u.id === uid)?.name ?? `#${uid}`)

  // Pratinjau timeline
  const mulaiJam = Math.min(8, ...lain.map((e) => Math.floor(menitDari(e.jam_mulai)! / 60)), Math.floor((menitDari(f.jam_mulai) ?? 480) / 60))
  const akhirJam = Math.max(17, ...lain.map((e) => Math.ceil((menitDari(e.jam_selesai) ?? 0) / 60)), Math.ceil((menitDari(f.jam_selesai) ?? 0) / 60))
  const TJ = 38
  const posisi = (a: string | null, b: string | null) => {
    const s = menitDari(a) ?? 0
    const e = Math.max(menitDari(b) ?? s + 30, s + 20)
    return { top: ((s - mulaiJam * 60) / 60) * TJ, height: ((e - s) / 60) * TJ - 2 }
  }

  return (
    <div>
      <PageHeader
        title={ev ? 'Ubah Event / Meeting' : 'Buat Event / Meeting'}
        subtitle={<>Dibuka dari tombol Buat Penjadwalan, event otomatis masuk ke kalender tim <span className="mx-1.5 opacity-60">•</span> {tglPanjang()}</>}
        actions={
          <>
            <HeaderIconButton icon="arrowLeft" label="Kembali ke kalender" onClick={() => nav('/penjadwalan')} />
          </>
        }
      />
      <div className="grid items-start gap-5 lg:grid-cols-[1fr_300px]">
        <section className="rounded-2xl bg-slate-100/70 p-5">
          <h2 className="mb-3 text-[15px] font-semibold text-slate-800">{ev ? 'Ubah Event' : 'Buat Event Baru'}</h2>
          <form onSubmit={submit} className="rounded-xl bg-white shadow-sm ring-1 ring-slate-200/70">
            <div className="space-y-4 p-5">
              {err && <ErrorBox msg={err} />}
              <Langkah n={1} judul="Detail Event" />
              <Field label="Judul Event"><Input value={f.judul} onChange={set('judul')} required maxLength={255} placeholder="mis. Demo Kalista ke Manajemen" /></Field>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Jenis Event">
                  <Select value={f.jenis_event_id} onChange={pilihJenis} required>
                    <option value="">Pilih jenis event</option>
                    {jenisQ.data?.map((j) => <option key={j.id} value={j.id}>{j.nama_jenis}</option>)}
                  </Select>
                </Field>
                <Field label="Kategori Tim">
                  <Select value={kategori} onChange={(e) => ubahKategori(e.target.value)}>
                    <option value="all">Semua Tim</option>
                    {tim.data?.map((t) => <option key={t.id} value={t.id}>{String(t.nama_tim)}</option>)}
                    {kategori === 'kustom' && <option value="kustom">{timIds.length === 0 ? 'Tanpa tim (hanya peserta)' : 'Beberapa tim'}</option>}
                  </Select>
                </Field>
              </div>
              <Field label="Deskripsi"><Textarea rows={4} value={f.deskripsi} onChange={set('deskripsi')} placeholder="Agenda atau tujuan event" /></Field>
              <Field label="Terkait proyek (opsional)">
                <Select value={f.proyek_id} onChange={set('proyek_id')}>
                  <option value="">Tanpa proyek</option>
                  {proyek.data?.map((p) => <option key={p.id} value={p.id}>{String(p.nama_proyek)}</option>)}
                </Select>
              </Field>
            </div>

            <div className="space-y-4 border-t border-slate-100 p-5">
              <Langkah n={2} judul="Waktu & Lokasi" />
              <div className={`grid gap-3 ${seharian ? '' : 'sm:grid-cols-3'}`}>
                <Field label="Tanggal"><Input type="date" value={f.tanggal} onChange={set('tanggal')} required /></Field>
                {!seharian && (
                  <>
                    <Field label="Jam Mulai"><Select value={f.jam_mulai} onChange={set('jam_mulai')}>{opsiJam(f.jam_mulai).map((j) => <option key={j}>{j}</option>)}</Select></Field>
                    <Field label="Jam Selesai"><Select value={f.jam_selesai} onChange={set('jam_selesai')}>{opsiJam(f.jam_selesai).map((j) => <option key={j}>{j}</option>)}</Select></Field>
                  </>
                )}
              </div>
              {seharian && <p className="text-xs text-slate-500">Jenis event ini berlangsung seharian, jam tidak perlu diisi.</p>}
              <div className="flex items-center gap-3">
                <Toggle checked={berulang} onChange={setBerulang} label="Ulangi event ini" />
                <span className="text-[13px] font-medium text-slate-700">Ulangi event ini</span>
                {berulang ? (
                  <Select className="!w-auto !py-1.5" value={f.ulang} onChange={set('ulang')} aria-label="Pengulangan">
                    <option value="harian">Setiap hari</option><option value="mingguan">Setiap minggu</option><option value="bulanan">Setiap bulan</option>
                  </Select>
                ) : <span className="text-[13px] text-slate-400">Tidak berulang</span>}
              </div>
              <Field label="Mode Pelaksanaan">
                <Segmen value={f.mode} onChange={(v) => setF((p) => ({ ...p, mode: v }))} opsi={[{ v: 'offline', t: 'Offline' }, { v: 'online', t: 'Online' }, { v: 'hybrid', t: 'Hybrid' }]} />
              </Field>
              {f.mode !== 'online' && (
                <Field label="Lokasi">
                  <Select value={f.lokasi_id} onChange={set('lokasi_id')}>
                    <option value="">Pilih lokasi</option>
                    {lokasi.data?.map((l) => <option key={l.id} value={l.id}>{String(l.nama_lokasi)}</option>)}
                  </Select>
                </Field>
              )}
              {f.mode !== 'offline' && (
                <Field label="Link meeting"><Input type="url" value={f.link_online} onChange={set('link_online')} placeholder="https://meet.google.com/…" /></Field>
              )}
            </div>

            <div className="border-t border-slate-100 p-5">
              <Langkah n={3} judul="Tim Terdampak" sub="Jadwal anggota dari tim terpilih ditandai sibuk di kalender" />
              <div className="grid gap-3 sm:grid-cols-3">
                {tim.data?.map((t) => {
                  const on = timIds.includes(t.id)
                  const jml = timDetail.data?.find((x) => x.id === t.id)?.jumlah_anggota
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => toggleTim(t.id)}
                      aria-pressed={on}
                      className={`flex items-start gap-2.5 rounded-lg border px-3 py-2.5 text-left transition ${on ? 'border-brand bg-[#e8f6f5]' : 'border-slate-200 hover:bg-slate-50'}`}
                    >
                      <span className={`mt-0.5 inline-flex h-4 w-4 items-center justify-center rounded border ${on ? 'border-brand bg-brand text-white' : 'border-slate-300 bg-white'}`}>
                        {on && <Icon name="check" size={11} strokeWidth={3} />}
                      </span>
                      <span>
                        <span className="block text-[13px] font-semibold text-slate-800">{String(t.nama_tim).startsWith('Tim') ? String(t.nama_tim) : `Tim ${String(t.nama_tim)}`}</span>
                        {jml != null && <span className="text-xs text-slate-500">{jml} anggota</span>}
                      </span>
                    </button>
                  )
                })}
              </div>
            </div>

            <div className="space-y-3 border-t border-slate-100 p-5">
              <Langkah n={4} judul="Assign Peserta" sub="Peserta mendapat notifikasi dan event masuk ke Tugas Saya masing-masing" />
              <div ref={boxCari} className="relative">
                <div className="relative">
                  <Icon name="search" size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <Input
                    className="!pl-9"
                    value={cari}
                    onChange={(e) => { setCari(e.target.value); setBukaCari(true) }}
                    onFocus={() => setBukaCari(true)}
                    onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); if (kandidat[0]) tambahPeserta(kandidat[0].id) } }}
                    placeholder="Cari dan tambahkan anggota tim…"
                  />
                </div>
                {bukaCari && (
                  <ul className="absolute z-20 mt-1 max-h-56 w-full overflow-y-auto rounded-lg bg-white py-1 shadow-xl ring-1 ring-slate-200">
                    {kandidat.length === 0 && <li className="px-3 py-2 text-sm text-slate-500">Tidak ada anggota yang cocok.</li>}
                    {kandidat.map((u) => (
                      <li key={u.id}>
                        <button type="button" onClick={() => tambahPeserta(u.id)} className="flex w-full items-center gap-2.5 px-3 py-2 text-left text-sm hover:bg-slate-50">
                          <Avatar nama={String(u.name)} size="sm" warna />{String(u.name)}
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              <ul className="divide-y divide-slate-100 rounded-lg border border-slate-100">
                {peserta.map((p) => (
                  <li key={p.id} className="flex flex-wrap items-center gap-3 px-3 py-2.5">
                    <Avatar nama={namaUser(p.id)} warna />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[13px] font-semibold text-slate-800">{namaUser(p.id)}</div>
                      <div className="truncate text-xs text-slate-500">{jabatan.get(p.id) ?? (p.id === meId ? 'Kamu' : '—')}</div>
                    </div>
                    {bentrok.has(p.id) && (
                      <span className="inline-flex max-w-[260px] items-center gap-1.5 truncate rounded-full bg-red-50 px-2.5 py-1 text-xs font-medium text-red-600" title={bentrok.get(p.id)}>
                        <i className="h-1.5 w-1.5 shrink-0 rounded-full bg-red-500" /> Bentrok: {bentrok.get(p.id)}
                      </span>
                    )}
                    <Select
                      className="!w-40 !py-1.5 text-[13px]"
                      value={p.peran}
                      disabled={p.id === meId}
                      onChange={(e) => setPeserta((l) => l.map((x) => (x.id === p.id ? { ...x, peran: e.target.value as Peran } : x)))}
                      aria-label={`Peran ${namaUser(p.id)}`}
                    >
                      {(Object.keys(PERAN_LABEL) as Peran[]).filter((k) => k !== 'penyelenggara' || p.id === meId).map((k) => <option key={k} value={k}>{PERAN_LABEL[k]}</option>)}
                    </Select>
                    <button
                      type="button"
                      disabled={p.id === meId}
                      onClick={() => setPeserta((l) => l.filter((x) => x.id !== p.id))}
                      className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:invisible"
                      aria-label={`Hapus ${namaUser(p.id)}`}
                    >
                      <Icon name="x" size={16} />
                    </button>
                  </li>
                ))}
              </ul>
            </div>

            <div className="space-y-3 border-t border-slate-100 p-5">
              <Langkah n={5} judul="Pengingat" />
              <div className="grid items-end gap-3 sm:grid-cols-[1fr_1fr]">
                <Field label="Kirim Pengingat">
                  <Select value={f.pengingat} onChange={set('pengingat')}>
                    {PENGINGAT.map((o) => <option key={o.v} value={o.v}>{o.t}</option>)}
                    {!PENGINGAT.some((o) => o.v === f.pengingat) && <option value={f.pengingat}>{f.pengingat} menit sebelumnya</option>}
                  </Select>
                </Field>
                <label className="flex items-center gap-2 pb-2.5 text-[13px] text-slate-700">
                  <input type="checkbox" className="h-4 w-4 accent-[#00797e]" checked={kirimEmail} onChange={(e) => setKirimEmail(e.target.checked)} />
                  Kirim notifikasi email ke semua peserta
                </label>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="ghost" onClick={() => nav('/penjadwalan')}>Batal</Button>
                <Button disabled={simpan.isPending}>{simpan.isPending ? 'Menyimpan…' : ev ? 'Simpan perubahan' : 'Simpan Event'}</Button>
              </div>
            </div>
          </form>
        </section>

        <div className="space-y-5">
          <section className="rounded-2xl bg-slate-100/70 p-5">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-[15px] font-semibold text-slate-800">Pratinjau Kalender</h2>
              <span className="text-xs text-slate-500">{f.tanggal ? new Date(f.tanggal + 'T00:00').toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'short' }) : ''}</span>
            </div>
            <div className="space-y-3 rounded-xl bg-white p-4 shadow-sm ring-1 ring-slate-200/70">
              {seharian ? (
                <p className="py-6 text-center text-sm text-slate-500">Event seharian ditampilkan di bagian atas kalender.</p>
              ) : (
                <div className="relative ml-11" style={{ height: (akhirJam - mulaiJam) * TJ }}>
                  {Array.from({ length: akhirJam - mulaiJam }, (_, i) => (
                    <div key={i} className="absolute inset-x-0 border-t border-slate-100" style={{ top: i * TJ }}>
                      <span className="absolute -left-11 -top-2 text-[11px] text-slate-400">{String(mulaiJam + i).padStart(2, '0')}:00</span>
                    </div>
                  ))}
                  {lain.map((e) => {
                    const w = kategoriEvent(e, jumlahTim).warna
                    const p = posisi(e.jam_mulai, e.jam_selesai)
                    return (
                      <div key={e.id} className="absolute inset-x-1 overflow-hidden rounded-md px-2 py-1 text-[11px] leading-tight" style={{ ...p, backgroundColor: `${w}22`, color: w, borderLeft: `3px solid ${w}` }}>
                        <b className="block truncate">{e.judul}</b>
                        <span className="opacity-80">{jam(e.jam_mulai)} s.d. {jam(e.jam_selesai)}</span>
                      </div>
                    )
                  })}
                  {waktuOk && (
                    <div className="absolute inset-x-1 overflow-hidden rounded-md border border-dashed border-brand bg-[#d6efec]/70 px-2 py-1 text-[11px] leading-tight text-[#00666b]" style={posisi(f.jam_mulai, f.jam_selesai)}>
                      <b className="block truncate">{f.judul || 'Event baru'} (event baru)</b>
                      <span>{f.jam_mulai} s.d. {f.jam_selesai}</span>
                    </div>
                  )}
                </div>
              )}
              {bentrok.size > 0 && (
                <Notice tone="warning" icon="alertTriangle">
                  {bentrok.size} peserta punya jadwal bentrok. Event tetap bisa disimpan, peserta akan diminta konfirmasi.
                </Notice>
              )}
            </div>
          </section>

          <section className="rounded-2xl bg-slate-100/70 p-5">
            <h2 className="mb-3 text-[15px] font-semibold text-slate-800">Event Mendatang</h2>
            <ul className="divide-y divide-slate-100 rounded-xl bg-white px-4 shadow-sm ring-1 ring-slate-200/70">
              {mendatangQ.isLoading && <li className="py-4 text-center text-sm text-slate-500">Memuat…</li>}
              {mendatangQ.isSuccess && mendatang.length === 0 && <li className="py-6 text-center text-sm text-slate-500">Belum ada event mendatang.</li>}
              {mendatang.map((e) => (
                <li key={e.id} className="py-3 text-[13px]">
                  <div className="font-medium text-slate-800">{e.judul}</div>
                  <div className="text-xs text-slate-500">
                    {new Date(e.tanggal.slice(0, 10) + 'T00:00').toLocaleDateString('id-ID', { weekday: 'short', day: 'numeric', month: 'short' })}
                    {e.jam_mulai ? `, ${jam(e.jam_mulai)}` : ''} · {kategoriEvent(e, jumlahTim).nama}
                  </div>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>
    </div>
  )
}