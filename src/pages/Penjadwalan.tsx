import { useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { errorMessage, get, send } from '@/lib/api'
import { useAuth } from '@/auth/AuthContext'
import { useOptions } from '@/api/options'
import { Badge, Button, Card, ErrorBox, Field, Input, Modal, PageHeader, Select, Spinner, Textarea } from '@/components/ui'
import { iso, jam, label, namaBulan, tgl } from '@/lib/format'

interface Event {
  id: number
  judul: string
  nama_jenis: string
  warna: string | null
  tanggal: string
  jam_mulai: string | null
  jam_selesai: string | null
  mode_pelaksanaan: string
  nama_lokasi: string | null
  link_online: string | null
  penyelenggara_nama: string
  status: string
  jumlah_peserta: number
  jumlah_bentrok: number
}

const HARI = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min']

function EventForm({ defaultDate, onClose }: { defaultDate: string; onClose: () => void }) {
  const qc = useQueryClient()
  const jenis = useOptions('jenis-event')
  const lokasi = useOptions('lokasi')
  const proyek = useOptions('proyek')
  const tim = useOptions('tim')
  const users = useOptions('users')
  const [f, setF] = useState({
    judul: '', jenis_event_id: '', deskripsi: '', tanggal: defaultDate, jam_mulai: '09:00', jam_selesai: '10:00',
    mode_pelaksanaan: 'offline', lokasi_id: '', link_online: '', proyek_id: '', pengingat_menit: '30',
  })
  const [timIds, setTimIds] = useState<number[]>([])
  const [peserta, setPeserta] = useState<number[]>([])
  const [err, setErr] = useState('')
  const [bentrok, setBentrok] = useState<string[] | null>(null)

  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
    setF({ ...f, [k]: e.target.value })
  const multi = (setter: (v: number[]) => void) => (e: React.ChangeEvent<HTMLSelectElement>) =>
    setter(Array.from(e.target.selectedOptions, (o) => Number(o.value)))

  const cek = useMutation({
    mutationFn: () =>
      send<{ peserta: { user_id: number; bentrok: boolean; jadwal_bentrok: unknown[] }[]; jumlah_bentrok: number }>(
        'post', '/api/events/check-conflicts',
        { tanggal: f.tanggal, jam_mulai: f.jam_mulai, jam_selesai: f.jam_selesai, user_ids: peserta },
      ),
    onSuccess: (r) => {
      const nama = (id: number) => String(users.data?.find((u) => u.id === id)?.name ?? `#${id}`)
      const list = r.peserta.filter((p) => p.bentrok).map((p) => nama(p.user_id))
      setBentrok(list)
    },
    onError: (e) => setErr(errorMessage(e)),
  })

  const simpan = useMutation({
    mutationFn: () =>
      send('post', '/api/events', {
        judul: f.judul,
        jenis_event_id: Number(f.jenis_event_id),
        deskripsi: f.deskripsi || null,
        tanggal: f.tanggal,
        jam_mulai: f.jam_mulai || null,
        jam_selesai: f.jam_selesai || null,
        mode_pelaksanaan: f.mode_pelaksanaan,
        lokasi_id: f.lokasi_id ? Number(f.lokasi_id) : null,
        link_online: f.link_online || null,
        proyek_id: f.proyek_id ? Number(f.proyek_id) : null,
        tim_ids: timIds,
        peserta: peserta.map((id) => ({ user_id: id, peran: 'wajib' })),
        pengingat_menit: Number(f.pengingat_menit),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['events'] })
      onClose()
    },
    onError: (e) => setErr(errorMessage(e)),
  })

  const submit = (e: FormEvent) => {
    e.preventDefault()
    setErr('')
    simpan.mutate()
  }

  return (
    <Modal title="Buat Event / Meeting" onClose={onClose} wide>
      <form onSubmit={submit} className="space-y-3">
        {err && <ErrorBox msg={err} />}
        <Field label="Judul event"><Input value={f.judul} onChange={set('judul')} required maxLength={255} /></Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Jenis event">
            <Select value={f.jenis_event_id} onChange={set('jenis_event_id')} required>
              <option value="">— Pilih —</option>
              {jenis.data?.map((j) => <option key={j.id} value={j.id}>{String(j.nama_jenis)}</option>)}
            </Select>
          </Field>
          <Field label="Proyek">
            <Select value={f.proyek_id} onChange={set('proyek_id')}>
              <option value="">— Tanpa proyek —</option>
              {proyek.data?.map((p) => <option key={p.id} value={p.id}>{String(p.nama_proyek)}</option>)}
            </Select>
          </Field>
          <Field label="Tanggal"><Input type="date" value={f.tanggal} onChange={set('tanggal')} required /></Field>
          <div className="grid grid-cols-2 gap-2">
            <Field label="Mulai"><Input type="time" value={f.jam_mulai} onChange={set('jam_mulai')} /></Field>
            <Field label="Selesai"><Input type="time" value={f.jam_selesai} onChange={set('jam_selesai')} /></Field>
          </div>
          <Field label="Mode">
            <Select value={f.mode_pelaksanaan} onChange={set('mode_pelaksanaan')}>
              <option value="offline">Offline</option><option value="online">Online</option><option value="hybrid">Hybrid</option>
            </Select>
          </Field>
          <Field label="Pengingat (menit sebelum)"><Input type="number" min={0} value={f.pengingat_menit} onChange={set('pengingat_menit')} /></Field>
          {f.mode_pelaksanaan !== 'online' && (
            <Field label="Lokasi">
              <Select value={f.lokasi_id} onChange={set('lokasi_id')}>
                <option value="">— Pilih lokasi —</option>
                {lokasi.data?.map((l) => <option key={l.id} value={l.id}>{String(l.nama_lokasi)}</option>)}
              </Select>
            </Field>
          )}
          {f.mode_pelaksanaan !== 'offline' && (
            <Field label="Link online"><Input type="url" value={f.link_online} onChange={set('link_online')} placeholder="https://meet.google.com/…" /></Field>
          )}
        </div>
        <Field label="Deskripsi"><Textarea rows={2} value={f.deskripsi} onChange={set('deskripsi')} /></Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Undang tim" hint="Ctrl/Cmd + klik untuk pilih banyak">
            <select multiple size={5} className="w-full rounded-lg border border-slate-300 p-2 text-sm" value={timIds.map(String)} onChange={multi(setTimIds)}>
              {tim.data?.map((t) => <option key={t.id} value={t.id}>{String(t.nama_tim)}</option>)}
            </select>
          </Field>
          <Field label="Peserta">
            <select multiple size={5} className="w-full rounded-lg border border-slate-300 p-2 text-sm" value={peserta.map(String)} onChange={(e) => { multi(setPeserta)(e); setBentrok(null) }}>
              {users.data?.map((u) => <option key={u.id} value={u.id}>{String(u.name)}</option>)}
            </select>
          </Field>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Button type="button" variant="ghost" disabled={peserta.length === 0 || cek.isPending} onClick={() => cek.mutate()}>
            Cek bentrok jadwal
          </Button>
          {bentrok && (bentrok.length === 0
            ? <span className="text-sm text-emerald-700">Tidak ada bentrok.</span>
            : <span className="text-sm text-red-600">Bentrok: {bentrok.join(', ')}</span>)}
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="ghost" onClick={onClose}>Batal</Button>
          <Button disabled={simpan.isPending}>{simpan.isPending ? 'Menyimpan…' : 'Simpan event'}</Button>
        </div>
      </form>
    </Modal>
  )
}

function EventDetail({ ev, onClose, canEdit }: { ev: Event; onClose: () => void; canEdit: boolean }) {
  const qc = useQueryClient()
  const ubah = useMutation({
    mutationFn: (status: string) => send('put', `/api/events/${ev.id}/status`, { status }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['events'] })
      onClose()
    },
    onError: (e) => alert(errorMessage(e)),
  })
  return (
    <Modal title="Detail Event" onClose={onClose}>
      <div className="space-y-2 text-sm">
        <div className="text-lg font-semibold">{ev.judul}</div>
        <div className="flex gap-2"><Badge>{ev.nama_jenis}</Badge><Badge tone={ev.status}>{label(ev.status)}</Badge></div>
        <p>{tgl(ev.tanggal)} · {jam(ev.jam_mulai)}–{jam(ev.jam_selesai)}</p>
        <p>{label(ev.mode_pelaksanaan)}{ev.nama_lokasi ? ` · ${ev.nama_lokasi}` : ''}</p>
        {ev.link_online && <p><a className="text-brand underline" href={ev.link_online} target="_blank" rel="noreferrer">Buka link meeting</a></p>}
        <p>Penyelenggara: {ev.penyelenggara_nama} · {ev.jumlah_peserta} peserta{ev.jumlah_bentrok > 0 ? ` · ${ev.jumlah_bentrok} bentrok` : ''}</p>
      </div>
      {canEdit && ev.status === 'dijadwalkan' && (
        <div className="mt-4 flex flex-wrap gap-2">
          <Button onClick={() => ubah.mutate('selesai')}>Tandai selesai</Button>
          <Button variant="ghost" onClick={() => ubah.mutate('dijadwal_ulang')}>Jadwal ulang</Button>
          <Button variant="danger" onClick={() => confirm('Batalkan event ini?') && ubah.mutate('dibatalkan')}>Batalkan</Button>
        </div>
      )}
    </Modal>
  )
}

export default function Penjadwalan() {
  const { can } = useAuth()
  const today = new Date()
  const [cursor, setCursor] = useState(new Date(today.getFullYear(), today.getMonth(), 1))
  const [form, setForm] = useState<string | null>(null)
  const [sel, setSel] = useState<Event | null>(null)

  // Rentang kalender: dari Senin sebelum tanggal 1 sampai Minggu setelah akhir bulan.
  const { start, end, days } = useMemo(() => {
    const first = new Date(cursor)
    const offset = (first.getDay() + 6) % 7
    const s = new Date(first.getFullYear(), first.getMonth(), 1 - offset)
    const last = new Date(first.getFullYear(), first.getMonth() + 1, 0)
    const tail = 6 - ((last.getDay() + 6) % 7)
    const e = new Date(last.getFullYear(), last.getMonth(), last.getDate() + tail)
    const list: Date[] = []
    for (let d = new Date(s); d <= e; d.setDate(d.getDate() + 1)) list.push(new Date(d))
    return { start: iso(s), end: iso(e), days: list }
  }, [cursor])

  const q = useQuery({
    queryKey: ['events', start, end],
    queryFn: async () => get<Event[]>('/api/events', { dari: start, sampai: end }),
  })
  const byDay = useMemo(() => {
    const m = new Map<string, Event[]>()
    for (const e of q.data ?? []) {
      const key = e.tanggal.slice(0, 10)
      m.set(key, [...(m.get(key) ?? []), e])
    }
    return m
  }, [q.data])
  const todayKey = iso(today)
  const agenda = byDay.get(todayKey) ?? []

  return (
    <div className="space-y-4">
      <PageHeader
        title="Penjadwalan"
        subtitle="Jadwal seluruh tim IT KUT"
        actions={can('penjadwalan', 'buat') && <Button variant="ghost" className="!text-brand" onClick={() => setForm(todayKey)}>+ Buat Penjadwalan</Button>}
      />
      <div className="grid gap-4 lg:grid-cols-[1fr_280px]">
        <Card>
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Button variant="ghost" onClick={() => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() - 1, 1))}>‹</Button>
              <Button variant="ghost" onClick={() => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1))}>›</Button>
              <h2 className="font-semibold">{namaBulan(cursor.getMonth())} {cursor.getFullYear()}</h2>
            </div>
            <Button variant="ghost" onClick={() => setCursor(new Date(today.getFullYear(), today.getMonth(), 1))}>Hari ini</Button>
          </div>
          {q.isError && <ErrorBox msg={errorMessage(q.error)} />}
          {q.isLoading && <Spinner />}
          <div className="grid grid-cols-7 overflow-hidden rounded-lg border text-xs">
            {HARI.map((h) => <div key={h} className="bg-slate-50 p-2 text-center font-medium text-slate-500">{h}</div>)}
            {days.map((d) => {
              const key = iso(d)
              const evs = byDay.get(key) ?? []
              const inMonth = d.getMonth() === cursor.getMonth()
              return (
                <div
                  key={key}
                  onClick={() => can('penjadwalan', 'buat') && setForm(key)}
                  className={`min-h-24 cursor-pointer border-t border-l p-1 ${inMonth ? '' : 'bg-slate-50 text-slate-400'}`}
                >
                  <div className={`mb-1 text-right ${key === todayKey ? 'font-bold text-brand' : ''}`}>{d.getDate()}</div>
                  {evs.slice(0, 3).map((e) => (
                    <button
                      key={e.id}
                      onClick={(ev) => { ev.stopPropagation(); setSel(e) }}
                      className={`mb-0.5 block w-full truncate rounded px-1 py-0.5 text-left text-[11px] ${e.status === 'dibatalkan' ? 'line-through opacity-60' : ''}`}
                      style={{ backgroundColor: `${e.warna ?? '#00797e'}22`, borderLeft: `3px solid ${e.warna ?? '#00797e'}` }}
                    >
                      {jam(e.jam_mulai)} {e.judul}
                    </button>
                  ))}
                  {evs.length > 3 && <div className="text-[11px] text-slate-500">+{evs.length - 3} lainnya</div>}
                </div>
              )
            })}
          </div>
        </Card>
        <Card>
          <h3 className="mb-3 font-semibold">Agenda Hari Ini</h3>
          {agenda.length === 0 && <p className="text-sm text-slate-500">Tidak ada agenda hari ini.</p>}
          <div className="space-y-2">
            {agenda.map((e) => (
              <button key={e.id} onClick={() => setSel(e)} className="block w-full rounded-lg border-l-4 bg-slate-50 p-2 text-left text-sm" style={{ borderColor: e.warna ?? '#00797e' }}>
                <div className="text-xs text-slate-500">{jam(e.jam_mulai)} – {jam(e.jam_selesai)}</div>
                <div className="font-medium">{e.judul}</div>
                <div className="text-xs text-slate-500">{e.nama_lokasi ?? label(e.mode_pelaksanaan)}</div>
              </button>
            ))}
          </div>
        </Card>
      </div>
      {form && <EventForm defaultDate={form} onClose={() => setForm(null)} />}
      {sel && <EventDetail ev={sel} onClose={() => setSel(null)} canEdit={can('penjadwalan', 'ubah')} />}
    </div>
  )
}
