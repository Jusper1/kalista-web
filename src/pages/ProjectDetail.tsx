import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { download, errorMessage, get, send, upload } from '@/lib/api'
import { useAuth } from '@/auth/AuthContext'
import { Avatar, Badge, Button, Card, ErrorBox, PageHeader, Select, Spinner, Stat } from '@/components/ui'
import { EditProjectModal, PhaseModal } from '@/components/ProjectModals'
import { STATUS_PHASE } from '@/components/projectConst'
import type { PhaseData, ProyekData } from '@/components/ProjectModals'
import { label, tgl } from '@/lib/format'

interface Material {
  id: number
  nama_file: string
  ukuran: number
  nama_pengunggah: string | null
}
interface Detail extends ProyekData {
  kode_proyek: string
  pic_nama: string | null
  progres: number
  phases: (PhaseData & { id: number })[] | null
  materials: Material[] | null
}

const ukuran = (b: number) => (b >= 1048576 ? `${(b / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`)

export default function ProjectDetail() {
  const { id } = useParams()
  const { can } = useAuth()
  const qc = useQueryClient()
  const key = ['project', id]
  const [editProyek, setEditProyek] = useState(false)
  const [phaseForm, setPhaseForm] = useState<PhaseData | 'new' | null>(null)
  const [msg, setMsg] = useState('')

  const q = useQuery({ queryKey: key, queryFn: () => get<Detail>(`/api/projects/${id}`) })
  const refresh = () => {
    qc.invalidateQueries({ queryKey: key })
    qc.invalidateQueries({ queryKey: ['project-list'] })
  }
  const fail = (e: unknown) => setMsg(errorMessage(e))

  const up = useMutation({
    mutationFn: (f: File) => upload(`/api/projects/${id}/materials`, 'file', f),
    onSuccess: refresh,
    onError: fail,
  })
  const delMat = useMutation({
    mutationFn: (mid: number) => send('delete', `/api/projects/${id}/materials/${mid}`),
    onSuccess: refresh,
    onError: fail,
  })
  const delPhase = useMutation({
    mutationFn: (pid: number) => send('delete', `/api/projects/${id}/phases/${pid}`),
    onSuccess: refresh,
    onError: fail,
  })
  // Ganti status fase langsung dari daftar, tanpa membuka form.
  const setStatus = useMutation({
    mutationFn: ({ p, status }: { p: PhaseData; status: string }) =>
      send('put', `/api/projects/${id}/phases/${p.id}`, {
        urutan: p.urutan,
        nama_phase: p.nama_phase,
        tanggal_mulai: p.tanggal_mulai,
        tanggal_selesai: p.tanggal_selesai,
        status,
        anggota: (p.anggota ?? []).map((a) => ({ user_id: a.user_id, peran: a.peran })),
      }),
    onSuccess: refresh,
    onError: fail,
  })

  if (q.isLoading) return <Spinner />
  if (q.isError || !q.data) return <ErrorBox msg={errorMessage(q.error)} />
  const d = q.data
  const phases = d.phases ?? []
  const canEdit = can('manajemen_project', 'ubah')
  const nextUrutan = Math.max(0, ...phases.map((p) => p.urutan)) + 1
  const anggotaUnik = new Set(phases.flatMap((p) => (p.anggota ?? []).map((a) => a.user_id))).size

  return (
    <div className="space-y-4">
      <PageHeader
        title={d.nama_proyek}
        subtitle={`${d.kode_proyek} · ${d.klien_unit ?? 'Tanpa klien'}`}
        actions={
          <>
            {canEdit && <Button variant="ghost" className="!text-brand" onClick={() => setEditProyek(true)}>Ubah Project</Button>}
            <Link to="/project" className="rounded-lg bg-white/15 px-3 py-2 text-sm hover:bg-white/25">‹ Kembali</Link>
          </>
        }
      />
      {msg && <ErrorBox msg={msg} />}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Progres" value={`${d.progres}%`} />
        <Stat label="Fase" value={`${phases.filter((p) => p.status === 'selesai').length} / ${phases.length} selesai`} />
        <Stat label="Anggota" value={anggotaUnik} />
        <Stat label="Status" value={label(d.status)} />
      </div>

      <Card>
        <h3 className="mb-3 font-semibold">Informasi Project</h3>
        <dl className="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2 lg:grid-cols-4">
          <div><dt className="text-xs text-slate-500">Project manager</dt><dd className="mt-0.5">{d.pic_nama ? <span className="flex items-center gap-1.5"><Avatar nama={d.pic_nama} />{d.pic_nama}</span> : '—'}</dd></div>
          <div><dt className="text-xs text-slate-500">Klien atau unit</dt><dd className="mt-0.5">{d.klien_unit ?? '—'}</dd></div>
          <div><dt className="text-xs text-slate-500">Mulai</dt><dd className="mt-0.5">{tgl(d.tanggal_mulai)}</dd></div>
          <div><dt className="text-xs text-slate-500">Target selesai</dt><dd className="mt-0.5">{tgl(d.tanggal_selesai)}</dd></div>
        </dl>
        <div className="mt-4">
          <div className="text-xs text-slate-500">Deskripsi</div>
          <p className="mt-0.5 whitespace-pre-line text-sm">{d.deskripsi || 'Belum ada deskripsi.'}</p>
        </div>
        <div className="mt-4 h-2 rounded bg-slate-100"><div className="h-2 rounded bg-brand" style={{ width: `${d.progres}%` }} /></div>
        <p className="mt-1 text-xs text-slate-500">Progres dihitung otomatis dari fase yang berstatus selesai.</p>
      </Card>

      <Card>
        <div className="mb-3 flex items-center justify-between">
          <h3 className="font-semibold">Fase Proyek</h3>
          {can('manajemen_project', 'buat') && <Button variant="ghost" onClick={() => setPhaseForm('new')}>+ Tambah fase</Button>}
        </div>
        {phases.length === 0 && <p className="text-sm text-slate-500">Belum ada fase.</p>}
        <div className="space-y-3">
          {phases.map((p) => (
            <div key={p.id} className="rounded-lg border p-3 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="font-medium">{p.urutan}. {p.nama_phase}</div>
                <div className="flex items-center gap-3">
                  {canEdit ? (
                    <Select
                      className="!w-auto !py-1 text-xs"
                      value={p.status}
                      disabled={setStatus.isPending}
                      onChange={(e) => setStatus.mutate({ p, status: e.target.value })}
                      aria-label="Status fase"
                    >
                      {STATUS_PHASE.map((s) => <option key={s} value={s}>{label(s)}</option>)}
                    </Select>
                  ) : (
                    <Badge tone={p.status === 'berjalan' ? 'dikerjakan' : p.status}>{label(p.status)}</Badge>
                  )}
                  {canEdit && <button className="text-xs text-brand hover:underline" onClick={() => setPhaseForm(p)}>Ubah</button>}
                  {can('manajemen_project', 'hapus') && (
                    <button className="text-xs text-red-600 hover:underline" onClick={() => confirm('Hapus fase ini?') && delPhase.mutate(p.id)}>Hapus</button>
                  )}
                </div>
              </div>
              <div className="text-xs text-slate-500">{tgl(p.tanggal_mulai)} – {tgl(p.tanggal_selesai)}</div>
              <div className="mt-2 flex flex-wrap gap-2">
                {(p.anggota ?? []).length === 0 && <span className="text-xs text-slate-400">Belum ada anggota</span>}
                {(p.anggota ?? []).map((a) => (
                  <span key={`${a.user_id}-${a.peran}`} className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 py-0.5 pl-0.5 pr-2 text-xs">
                    <Avatar nama={a.nama} />{a.nama}<span className="text-slate-500">· {a.peran}</span>
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      </Card>

      <Card>
        <div className="mb-3 flex items-center justify-between">
          <h3 className="font-semibold">Materi</h3>
          {can('manajemen_project', 'buat') && (
            <label className="cursor-pointer rounded-lg border border-slate-300 px-3 py-1.5 text-sm hover:bg-slate-50">
              {up.isPending ? 'Mengunggah…' : '+ Unggah materi'}
              <input type="file" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) up.mutate(f); e.target.value = '' }} />
            </label>
          )}
        </div>
        {(d.materials ?? []).length === 0 && <p className="text-sm text-slate-500">Belum ada materi.</p>}
        {(d.materials ?? []).map((m) => (
          <div key={m.id} className="flex items-center justify-between border-t py-2 text-sm">
            <span>{m.nama_file} <span className="text-xs text-slate-400">({ukuran(m.ukuran)}{m.nama_pengunggah ? ` · ${m.nama_pengunggah}` : ''})</span></span>
            <span className="flex items-center gap-3">
              <Button variant="ghost" onClick={() => download(`/api/projects/${id}/materials/${m.id}/download`, m.nama_file).catch(fail)}>Unduh</Button>
              {can('manajemen_project', 'hapus') && <button className="text-xs text-red-600 hover:underline" onClick={() => confirm('Hapus materi ini?') && delMat.mutate(m.id)}>Hapus</button>}
            </span>
          </div>
        ))}
      </Card>

      {editProyek && <EditProjectModal proyek={d} onClose={() => setEditProyek(false)} />}
      {phaseForm && (
        <PhaseModal
          proyekId={d.id}
          phase={phaseForm === 'new' ? undefined : phaseForm}
          nextUrutan={nextUrutan}
          onClose={() => setPhaseForm(null)}
        />
      )}
    </div>
  )
}
