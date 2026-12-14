import { useState } from 'react'
import type { FormEvent } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { errorMessage, get, send } from '@/lib/api'
import { useOptions } from '@/api/options'
import { Button, ErrorBox, Field, Input, Modal, Select, Spinner, Textarea } from '@/components/ui'
import { label } from '@/lib/format'

interface TugasDetail {
  id: number
  judul: string
  deskripsi: string | null
  jenis_tugas: string
  prioritas: string
  proyek_id: number | null
  event_id: number | null
  tanggal_mulai: string | null
  deadline: string
  blok_waktu: boolean
  status: string
  penerima: { id: number; name: string }[] | null
}

/** Ubah isi tugas (judul, prioritas, deadline, penerima, status). Hak ubah tetap dicek backend: pemberi tugas atau admin. */
export default function TaskEditModal({ taskId, onClose }: { taskId: number; onClose: () => void }) {
  const q = useQuery({ queryKey: ['tugas-detail', taskId], queryFn: () => get<TugasDetail>(`/api/tugas/${taskId}`) })
  return (
    <Modal title="Ubah Tugas" onClose={onClose} wide>
      {q.isLoading && <Spinner />}
      {q.isError && <ErrorBox msg={errorMessage(q.error)} />}
      {q.data && <Form t={q.data} onClose={onClose} />}
    </Modal>
  )
}

function Form({ t, onClose }: { t: TugasDetail; onClose: () => void }) {
  const qc = useQueryClient()
  const proyek = useOptions('proyek')
  const users = useOptions('users')
  const [f, setF] = useState({
    judul: t.judul,
    deskripsi: t.deskripsi ?? '',
    jenis_tugas: t.jenis_tugas,
    prioritas: t.prioritas,
    tanggal_mulai: t.tanggal_mulai ?? '',
    deadline: t.deadline,
    proyek_id: t.proyek_id ? String(t.proyek_id) : '',
    status: t.status,
  })
  const [pilih, setPilih] = useState<number[]>((t.penerima ?? []).map((p) => p.id))
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value })
  const toggle = (id: number) => setPilih((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]))

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (pilih.length === 0) return setErr('Pilih minimal satu penerima tugas')
    setErr('')
    setBusy(true)
    try {
      await send('put', `/api/tugas/${t.id}`, {
        judul: f.judul.trim(),
        deskripsi: f.deskripsi.trim() || null,
        jenis_tugas: f.jenis_tugas,
        prioritas: f.prioritas,
        tanggal_mulai: f.tanggal_mulai || null,
        deadline: f.deadline,
        proyek_id: f.proyek_id ? Number(f.proyek_id) : null,
        event_id: t.event_id,
        blok_waktu: t.blok_waktu,
        ditugaskan_ke: pilih,
      })
      if (f.status !== t.status) await send('put', `/api/tugas/${t.id}/status`, { status: f.status })
      await Promise.all([
        qc.invalidateQueries({ queryKey: ['tugas'] }),
        qc.invalidateQueries({ queryKey: ['tugas-detail'] }),
        qc.invalidateQueries({ queryKey: ['tim-anggota'] }),
      ])
      onClose()
    } catch (e) {
      setErr(errorMessage(e))
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="space-y-3">
      {err && <ErrorBox msg={err} />}
      <Field label="Judul *"><Input value={f.judul} onChange={set('judul')} required maxLength={255} /></Field>
      <Field label="Deskripsi"><Textarea rows={3} value={f.deskripsi} onChange={set('deskripsi')} /></Field>
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="Jenis">
          <Select value={f.jenis_tugas} onChange={set('jenis_tugas')}>
            <option value="development">Development</option><option value="bug_fixing">Bug Fixing</option><option value="lainnya">Lainnya</option>
          </Select>
        </Field>
        <Field label="Prioritas">
          <Select value={f.prioritas} onChange={set('prioritas')}>
            <option value="rendah">Rendah</option><option value="sedang">Sedang</option><option value="tinggi">Tinggi</option>
          </Select>
        </Field>
        <Field label="Status">
          <Select value={f.status} onChange={set('status')}>
            {['belum_mulai', 'dikerjakan', 'selesai'].map((s) => <option key={s} value={s}>{label(s)}</option>)}
          </Select>
        </Field>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="Mulai"><Input type="date" value={f.tanggal_mulai} onChange={set('tanggal_mulai')} /></Field>
        <Field label="Deadline *"><Input type="date" value={f.deadline} onChange={set('deadline')} required /></Field>
        <Field label="Project">
          <Select value={f.proyek_id} onChange={set('proyek_id')}>
            <option value="">— Tanpa project —</option>
            {proyek.data?.map((p) => <option key={p.id} value={p.id}>{String(p.nama_proyek)}</option>)}
          </Select>
        </Field>
      </div>
      <Field label="Penerima tugas" hint={`${pilih.length} dipilih (maksimal 20)`}>
        <div className="grid max-h-40 gap-1 overflow-y-auto rounded-lg border p-2 sm:grid-cols-2">
          {users.data?.map((u) => (
            <label key={u.id} className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={pilih.includes(u.id)} onChange={() => toggle(u.id)} />
              {String(u.name)}
            </label>
          ))}
        </div>
      </Field>
      <div className="flex justify-end gap-2 pt-2">
        <Button type="button" variant="ghost" onClick={onClose}>Batal</Button>
        <Button disabled={busy}>{busy ? 'Menyimpan…' : 'Simpan'}</Button>
      </div>
    </form>
  )
}
