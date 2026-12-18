import { useState } from 'react'
import type { FormEvent } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { errorMessage, get, send } from '@/lib/api'
import { Badge, Button, ErrorBox, Field, Modal, Notice, Select, Spinner, Textarea } from '@/components/ui'
import { Icon } from '@/components/icons'
import { tgl, tglJam } from '@/lib/format'
import { JENIS_LABEL, PRIORITAS_LABEL, STATUS_LABEL } from '@/lib/tugas'
import type { TugasDetail } from '@/lib/tugas'

export default function TugasUpdateModal({ taskId, onClose }: { taskId: number; onClose: () => void }) {
  const q = useQuery({ queryKey: ['tugas-detail', taskId], queryFn: () => get<TugasDetail>(`/api/tugas/${taskId}`) })
  if (q.data) return <Form t={q.data} onClose={onClose} />
  return (
    <Modal title="Update Tugas" onClose={onClose}>
      {q.isLoading && <Spinner />}
      {q.isError && <ErrorBox msg={errorMessage(q.error)} />}
    </Modal>
  )
}

function Baris({ k, children }: { k: string; children: React.ReactNode }) {
  return (
    <div className="flex gap-4 text-[13px]">
      <span className="w-16 shrink-0 text-slate-500">{k}</span>
      <span className="min-w-0 text-slate-800">{children}</span>
    </div>
  )
}

function Form({ t, onClose }: { t: TugasDetail; onClose: () => void }) {
  const qc = useQueryClient()
  const [status, setStatus] = useState(t.status)
  const [catatan, setCatatan] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)

  const dibuat = t.riwayat?.find((r) => !r.status_lama)?.waktu
  const pemberi = t.diberikan_oleh_saya ? 'kamu sendiri' : t.diberikan_oleh_nama
  const catatanLama = [...(t.riwayat ?? [])].reverse().filter((r) => r.catatan).slice(0, 3)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setErr('')
    const adaCatatan = catatan.trim() !== ''
    if (status === t.status && !adaCatatan) return onClose()
    setBusy(true)
    try {
      await send('put', `/api/tugas/${t.id}/status`, { status, ...(adaCatatan ? { catatan: catatan.trim() } : {}) })
      await Promise.all(
        ['tugas', 'tugas-detail', 'tugas-selesai', 'tim-anggota'].map((k) => qc.invalidateQueries({ queryKey: [k] })),
      )
      onClose()
    } catch (e) {
      setErr(errorMessage(e))
      setBusy(false)
    }
  }

  return (
    <Modal
      title="Update Tugas"
      subtitle={`Diberikan ${pemberi}${dibuat ? ` pada ${tgl(dibuat)}` : ''}`}
      onClose={onClose}
      footer={
        <>
          <Button type="button" variant="ghost" onClick={onClose}>Batal</Button>
          <Button type="submit" form="form-update-tugas" disabled={busy}>{busy ? 'Menyimpan…' : 'Simpan perubahan'}</Button>
        </>
      }
    >
      <form id="form-update-tugas" onSubmit={submit} className="space-y-4">
        {err && <ErrorBox msg={err} />}

        <div className="space-y-3 rounded-xl border border-slate-200 p-4">
          <div className="flex items-start justify-between gap-3">
            <div className="text-sm font-semibold text-slate-800">{t.judul}</div>
            <span title="Isi tugas dikunci" className="text-slate-400"><Icon name="lock" size={15} /></span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            <Badge tone={t.jenis_tugas} dot>{JENIS_LABEL[t.jenis_tugas] ?? t.jenis_tugas}</Badge>
            <Badge tone={t.prioritas} dot>{PRIORITAS_LABEL[t.prioritas] ?? t.prioritas}</Badge>
          </div>
          {t.deskripsi && <p className="whitespace-pre-line text-[13px] text-slate-600">{t.deskripsi}</p>}
          <div className="space-y-1.5 border-t border-slate-100 pt-3">
            <Baris k="Mulai">{tgl(t.tanggal_mulai)}</Baris>
            <Baris k="Deadline">{tgl(t.deadline)}</Baris>
            <Baris k="Proyek">{t.proyek_nama ?? '—'}</Baris>
          </div>
        </div>

        <Field label="Status">
          <Select value={status} onChange={(e) => setStatus(e.target.value)}>
            {['belum_mulai', 'dikerjakan', 'selesai'].map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
          </Select>
        </Field>

        <Field label="Catatan update">
          <Textarea rows={4} value={catatan} onChange={(e) => setCatatan(e.target.value)} placeholder="Tulis perkembangan terbaru tugas ini" />
        </Field>

        {catatanLama.length > 0 && (
          <div className="space-y-2">
            <div className="text-[13px] font-medium text-slate-700">Catatan sebelumnya</div>
            <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200">
              {catatanLama.map((r, i) => (
                <li key={i} className="px-3 py-2.5">
                  <div className="text-xs text-slate-500">{[r.diubah_oleh, tglJam(r.waktu)].filter(Boolean).join(', ')}</div>
                  <p className="mt-0.5 whitespace-pre-line text-[13px] text-slate-700">{r.catatan}</p>
                </li>
              ))}
            </ul>
          </div>
        )}

        <Notice tone="info">
          Kamu hanya bisa mengubah status dan menambah catatan. Status Selesai memindahkan tugas ke halaman Tugas Selesai. Kalau detail tugas perlu diganti, minta ke pemberi tugas.
        </Notice>
      </form>
    </Modal>
  )
}