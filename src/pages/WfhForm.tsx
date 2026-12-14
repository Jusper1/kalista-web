import { useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { errorMessage, send } from '@/lib/api'
import { Button, Card, ErrorBox, Field, Input, PageHeader, Select, Textarea } from '@/components/ui'
import { iso } from '@/lib/format'

interface Aktivitas {
  jam_mulai: string
  jam_selesai: string
  deskripsi: string
  status_aktivitas: string
}
const baru = (): Aktivitas => ({ jam_mulai: '09:00', jam_selesai: '10:00', deskripsi: '', status_aktivitas: 'selesai' })

export default function WfhForm() {
  const nav = useNavigate()
  const [f, setF] = useState({ tanggal: iso(new Date()), jam_mulai: '08:00', jam_selesai: '17:00', lokasi_kerja: 'Rumah', kendala: '', rencana_besok: '' })
  const [akt, setAkt] = useState<Aktivitas[]>([baru()])
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)

  const setA = (i: number, patch: Partial<Aktivitas>) => setAkt(akt.map((a, j) => (j === i ? { ...a, ...patch } : a)))
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value })

  const simpan = async (kirim: boolean) => {
    setErr('')
    setBusy(true)
    try {
      const r = await send<{ id: number }>('post', '/api/wfh', {
        ...f,
        kendala: f.kendala.trim() || null,
        rencana_besok: f.rencana_besok.trim() || null,
        aktivitas: akt.filter((a) => a.deskripsi.trim()),
      })
      if (kirim) await send('post', `/api/wfh/${r.id}/submit`)
      nav('/wfh')
    } catch (e) {
      setErr(errorMessage(e))
      setBusy(false)
    }
  }
  const submit = (e: FormEvent) => {
    e.preventDefault()
    simpan(true)
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <PageHeader
        title="Laporan Work From Home"
        subtitle="Isi laporan pekerjaan harian selama WFH"
        actions={<Link to="/wfh" className="rounded-lg bg-white/15 px-3 py-2 text-sm hover:bg-white/25">← Kembali</Link>}
      />
      {err && <ErrorBox msg={err} />}
      <Card className="space-y-3">
        <h2 className="font-semibold">Informasi kerja</h2>
        <div className="grid gap-3 sm:grid-cols-4">
          <Field label="Tanggal *"><Input type="date" value={f.tanggal} onChange={set('tanggal')} required /></Field>
          <Field label="Jam mulai *"><Input type="time" value={f.jam_mulai} onChange={set('jam_mulai')} required /></Field>
          <Field label="Jam selesai *"><Input type="time" value={f.jam_selesai} onChange={set('jam_selesai')} required /></Field>
          <Field label="Lokasi kerja *"><Input value={f.lokasi_kerja} onChange={set('lokasi_kerja')} required /></Field>
        </div>
      </Card>
      <Card className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold">Aktivitas</h2>
          <Button type="button" variant="ghost" onClick={() => setAkt([...akt, baru()])}>+ Tambah aktivitas</Button>
        </div>
        {akt.map((a, i) => (
          <div key={i} className="grid gap-2 rounded-lg border p-3 sm:grid-cols-[110px_110px_1fr_150px_auto]">
            <Input type="time" value={a.jam_mulai} onChange={(e) => setA(i, { jam_mulai: e.target.value })} />
            <Input type="time" value={a.jam_selesai} onChange={(e) => setA(i, { jam_selesai: e.target.value })} />
            <Input placeholder="Apa yang dikerjakan" value={a.deskripsi} onChange={(e) => setA(i, { deskripsi: e.target.value })} />
            <Select value={a.status_aktivitas} onChange={(e) => setA(i, { status_aktivitas: e.target.value })}>
              <option value="selesai">Selesai</option>
              <option value="dikerjakan">Dikerjakan</option>
              <option value="belum_selesai">Belum selesai</option>
            </Select>
            {akt.length > 1 && <button type="button" className="text-slate-400 hover:text-red-600" onClick={() => setAkt(akt.filter((_, j) => j !== i))}>✕</button>}
          </div>
        ))}
      </Card>
      <Card className="grid gap-3 sm:grid-cols-2">
        <Field label="Kendala"><Textarea rows={3} value={f.kendala} onChange={set('kendala')} /></Field>
        <Field label="Rencana besok"><Textarea rows={3} value={f.rencana_besok} onChange={set('rencana_besok')} /></Field>
      </Card>
      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" disabled={busy} onClick={() => simpan(false)}>Simpan draft</Button>
        <Button disabled={busy}>{busy ? 'Menyimpan…' : 'Kirim laporan'}</Button>
      </div>
    </form>
  )
}