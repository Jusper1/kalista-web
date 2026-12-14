import { useState } from 'react'
import type { FormEvent } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { errorMessage, send } from '@/lib/api'
import { useOptions } from '@/api/options'
import FormModal from '@/components/FormModal'
import { Button, ErrorBox, Field, Input, Modal, Select } from '@/components/ui'
import { label } from '@/lib/format'

import { PERAN, STATUS_PHASE, STATUS_PROYEK } from './projectConst'

export interface ProyekData {
  id: number
  nama_proyek: string
  klien_unit: string | null
  deskripsi: string | null
  pic_id: number | null
  tanggal_mulai: string | null
  tanggal_selesai: string | null
  status: string
}

export interface PhaseData {
  id: number
  urutan: number
  nama_phase: string
  tanggal_mulai: string | null
  tanggal_selesai: string | null
  status: string
  anggota: { user_id: number; nama: string; peran: string }[] | null
}

function useRefreshProject() {
  const qc = useQueryClient()
  return () =>
    Promise.all([
      qc.invalidateQueries({ queryKey: ['project'] }),
      qc.invalidateQueries({ queryKey: ['project-list'] }),
      qc.invalidateQueries({ queryKey: ['resource'] }),
    ])
}

/** Ubah data dasar project (nama, klien, PIC, tanggal, status). Progres tidak diubah di sini: dihitung dari fase. */
export function EditProjectModal({ proyek, onClose }: { proyek: ProyekData; onClose: () => void }) {
  const users = useOptions('users')
  const refresh = useRefreshProject()
  return (
    <FormModal
      title="Ubah Project"
      initial={{ ...proyek }}
      fields={[
        { name: 'nama_proyek', label: 'Nama project', type: 'text', required: true },
        { name: 'klien_unit', label: 'Klien atau unit', type: 'text' },
        {
          name: 'pic_id',
          label: 'Project manager',
          type: 'select',
          options: (users.data ?? []).map((u) => ({ value: u.id, label: String(u.name) })),
        },
        { name: 'deskripsi', label: 'Deskripsi', type: 'textarea' },
        { name: 'tanggal_mulai', label: 'Mulai', type: 'date' },
        { name: 'tanggal_selesai', label: 'Target selesai', type: 'date' },
        {
          name: 'status',
          label: 'Status',
          type: 'select',
          required: true,
          options: STATUS_PROYEK.map((s) => ({ value: s, label: label(s) })),
        },
      ]}
      onSubmit={async (v) => {
        await send('put', `/api/projects/${proyek.id}`, v)
        await refresh()
        onClose()
      }}
      onClose={onClose}
    />
  )
}

/** Tambah atau ubah satu fase beserta anggota per peran. */
export function PhaseModal({
  proyekId,
  phase,
  nextUrutan,
  onClose,
}: {
  proyekId: number
  phase?: PhaseData
  nextUrutan: number
  onClose: () => void
}) {
  const users = useOptions('users')
  const refresh = useRefreshProject()
  const [nama, setNama] = useState(phase?.nama_phase ?? '')
  const [urutan, setUrutan] = useState(String(phase?.urutan ?? nextUrutan))
  const [mulai, setMulai] = useState(phase?.tanggal_mulai ?? '')
  const [selesai, setSelesai] = useState(phase?.tanggal_selesai ?? '')
  const [status, setStatus] = useState(phase?.status ?? 'belum_mulai')
  const [anggota, setAnggota] = useState<Record<string, number[]>>(() => {
    const out: Record<string, number[]> = {}
    for (const a of phase?.anggota ?? []) out[a.peran] = [...(out[a.peran] ?? []), a.user_id]
    return out
  })
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)

  // Peran bawaan + peran kustom yang sudah ada di fase ini.
  const peranList = [...new Set([...PERAN, ...Object.keys(anggota)])]
  const nm = (id: number) => String(users.data?.find((u) => u.id === id)?.name ?? `#${id}`)
  const add = (peran: string, uid: number) => setAnggota((p) => ({ ...p, [peran]: [...new Set([...(p[peran] ?? []), uid])] }))
  const del = (peran: string, uid: number) => setAnggota((p) => ({ ...p, [peran]: (p[peran] ?? []).filter((x) => x !== uid) }))

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setErr('')
    setBusy(true)
    const body = {
      urutan: Number(urutan),
      nama_phase: nama.trim(),
      tanggal_mulai: mulai || null,
      tanggal_selesai: selesai || null,
      status,
      anggota: Object.entries(anggota).flatMap(([peran, ids]) => ids.map((user_id) => ({ user_id, peran }))),
    }
    try {
      if (phase) await send('put', `/api/projects/${proyekId}/phases/${phase.id}`, body)
      else await send('post', `/api/projects/${proyekId}/phases`, body)
      await refresh()
      onClose()
    } catch (e) {
      setErr(errorMessage(e))
      setBusy(false)
    }
  }

  return (
    <Modal title={phase ? `Ubah Fase ${phase.urutan}` : 'Tambah Fase'} onClose={onClose} wide>
      <form onSubmit={submit} className="space-y-3">
        {err && <ErrorBox msg={err} />}
        <div className="grid gap-3 sm:grid-cols-[1fr_100px]">
          <Field label="Nama fase *"><Input value={nama} onChange={(e) => setNama(e.target.value)} required /></Field>
          <Field label="Urutan *"><Input type="number" min={1} value={urutan} onChange={(e) => setUrutan(e.target.value)} required /></Field>
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="Mulai"><Input type="date" value={mulai} onChange={(e) => setMulai(e.target.value)} /></Field>
          <Field label="Selesai"><Input type="date" value={selesai} onChange={(e) => setSelesai(e.target.value)} /></Field>
          <Field label="Status">
            <Select value={status} onChange={(e) => setStatus(e.target.value)}>
              {STATUS_PHASE.map((s) => <option key={s} value={s}>{label(s)}</option>)}
            </Select>
          </Field>
        </div>
        <div className="space-y-2">
          <div className="text-sm font-medium text-slate-700">Tim per peran</div>
          {peranList.map((peran) => (
            <div key={peran} className="flex flex-wrap items-center gap-2 rounded-lg border px-2 py-1.5">
              <span className="w-20 text-xs font-medium text-slate-500">{peran}</span>
              {(anggota[peran] ?? []).map((uid) => (
                <span key={uid} className="inline-flex items-center gap-1 rounded-full bg-brand-soft px-2 py-0.5 text-xs text-brand">
                  {nm(uid)}
                  <button type="button" aria-label="Hapus" onClick={() => del(peran, uid)}>✕</button>
                </span>
              ))}
              <select
                className="min-w-32 flex-1 bg-transparent text-xs outline-none"
                value=""
                onChange={(e) => e.target.value && add(peran, Number(e.target.value))}
              >
                <option value="">Tambah anggota…</option>
                {users.data?.filter((u) => !(anggota[peran] ?? []).includes(u.id)).map((u) => <option key={u.id} value={u.id}>{String(u.name)}</option>)}
              </select>
            </div>
          ))}
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="ghost" onClick={onClose}>Batal</Button>
          <Button disabled={busy}>{busy ? 'Menyimpan…' : 'Simpan'}</Button>
        </div>
      </form>
    </Modal>
  )
}
