import { useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { errorMessage, get, send } from '@/lib/api'
import { Button, Card, ErrorBox, Field, Input, PageHeader, Select, Spinner, Textarea } from '@/components/ui'
import { iso, jam, tgl } from '@/lib/format'

interface EventLite { id: number; judul: string; tanggal: string; jam_mulai: string | null; jam_selesai: string | null; status: string }
interface EventDetail extends EventLite { participants: { id: number; name: string }[] | null }
interface Keputusan { keputusan: string; pic_id: string; tenggat: string }

export default function MomForm() {
  const nav = useNavigate()
  const [eventId, setEventId] = useState('')
  const [agenda, setAgenda] = useState('')
  const [poin, setPoin] = useState<string[]>([''])
  const [hadir, setHadir] = useState<Record<number, string>>({})
  const [kep, setKep] = useState<Keputusan[]>([])
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)

  const events = useQuery({
    queryKey: ['events-untuk-mom'],
    queryFn: () => get<EventLite[]>('/api/events', {
      dari: iso(new Date(Date.now() - 60 * 864e5)),
      sampai: iso(new Date(Date.now() + 7 * 864e5)),
    }),
  })
  const detail = useQuery({
    queryKey: ['event', eventId],
    queryFn: () => get<EventDetail>(`/api/events/${eventId}`),
    enabled: !!eventId,
  })
  const peserta = detail.data?.participants ?? []

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setErr('')
    setBusy(true)
    try {
      await send('post', '/api/mom', {
        event_id: Number(eventId),
        agenda: agenda.trim(),
        pembahasan: poin.map((p) => p.trim()).filter(Boolean),
        kehadiran: peserta.map((p) => ({ user_id: p.id, status_kehadiran: hadir[p.id] ?? 'hadir' })),
        keputusan: kep
          .filter((k) => k.keputusan.trim() && k.pic_id && k.tenggat)
          .map((k) => ({ keputusan: k.keputusan.trim(), pic_id: Number(k.pic_id), tenggat: k.tenggat })),
      })
      nav('/mom')
    } catch (e) {
      setErr(errorMessage(e))
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <PageHeader
        title="Buat MoM"
        subtitle="Pilih meeting dulu, info rapat dan peserta akan terisi otomatis"
        actions={<Link to="/mom" className="rounded-lg bg-white/15 px-3 py-2 text-sm hover:bg-white/25">← Kembali</Link>}
      />
      {err && <ErrorBox msg={err} />}
      <Card className="space-y-3">
        <Field label="Meeting *">
          <Select value={eventId} onChange={(e) => { setEventId(e.target.value); setHadir({}) }} required>
            <option value="">— Pilih meeting —</option>
            {events.data?.filter((x) => x.status !== 'dibatalkan').map((x) => (
              <option key={x.id} value={x.id}>{tgl(x.tanggal)} · {jam(x.jam_mulai)} · {x.judul}</option>
            ))}
          </Select>
        </Field>
        {events.isLoading && <Spinner />}
        {eventId && detail.isLoading && <Spinner />}
      </Card>

      {detail.data && (
        <>
          <Card className="space-y-3">
            <h2 className="font-semibold">Pembahasan</h2>
            <Field label="Agenda"><Textarea rows={2} value={agenda} onChange={(e) => setAgenda(e.target.value)} /></Field>
            {poin.map((p, i) => (
              <div key={i} className="flex gap-2">
                <Input placeholder={`Poin pembahasan ${i + 1}`} value={p} onChange={(e) => setPoin(poin.map((x, j) => (j === i ? e.target.value : x)))} />
                {poin.length > 1 && <button type="button" className="text-slate-400 hover:text-red-600" onClick={() => setPoin(poin.filter((_, j) => j !== i))}>✕</button>}
              </div>
            ))}
            <Button type="button" variant="ghost" onClick={() => setPoin([...poin, ''])}>+ Tambah poin</Button>
          </Card>

          <Card className="space-y-2">
            <h2 className="font-semibold">Kehadiran</h2>
            {peserta.length === 0 && <p className="text-sm text-slate-500">Event ini belum punya peserta.</p>}
            {peserta.map((p) => (
              <div key={p.id} className="flex items-center justify-between border-t py-2 text-sm first:border-0">
                <span>{p.name}</span>
                <Select className="!w-36" value={hadir[p.id] ?? 'hadir'} onChange={(e) => setHadir({ ...hadir, [p.id]: e.target.value })}>
                  <option value="hadir">Hadir</option>
                  <option value="izin">Izin</option>
                  <option value="tidak_hadir">Tidak hadir</option>
                </Select>
              </div>
            ))}
          </Card>

          <Card className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold">Keputusan dan tindak lanjut</h2>
              <Button type="button" variant="ghost" onClick={() => setKep([...kep, { keputusan: '', pic_id: '', tenggat: '' }])}>+ Tambah keputusan</Button>
            </div>
            {kep.map((k, i) => (
              <div key={i} className="grid gap-2 rounded-lg border p-3 sm:grid-cols-[1fr_180px_150px_auto]">
                <Input placeholder="Keputusan" value={k.keputusan} onChange={(e) => setKep(kep.map((x, j) => (j === i ? { ...x, keputusan: e.target.value } : x)))} />
                <Select value={k.pic_id} onChange={(e) => setKep(kep.map((x, j) => (j === i ? { ...x, pic_id: e.target.value } : x)))}>
                  <option value="">PIC…</option>
                  {peserta.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                </Select>
                <Input type="date" value={k.tenggat} onChange={(e) => setKep(kep.map((x, j) => (j === i ? { ...x, tenggat: e.target.value } : x)))} />
                <button type="button" className="text-slate-400 hover:text-red-600" onClick={() => setKep(kep.filter((_, j) => j !== i))}>✕</button>
              </div>
            ))}
            {kep.length === 0 && <p className="text-sm text-slate-500">Belum ada keputusan. Baris yang PIC atau tenggatnya kosong tidak ikut disimpan.</p>}
          </Card>
          <div className="flex justify-end"><Button disabled={busy}>{busy ? 'Menyimpan…' : 'Simpan MoM'}</Button></div>
        </>
      )}
    </form>
  )
}