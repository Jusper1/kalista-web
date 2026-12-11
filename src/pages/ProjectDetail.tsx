import { Link, useParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { download, errorMessage, get, send, upload } from '@/lib/api'
import { useAuth } from '@/auth/AuthContext'
import { Badge, Button, Card, ErrorBox, PageHeader, Spinner, Stat } from '@/components/ui'
import { label, tgl } from '@/lib/format'

interface Phase {
  id: number
  urutan: number
  nama_phase: string
  tanggal_mulai: string | null
  tanggal_selesai: string | null
  status: string
  anggota: { id: number; user_id: number; nama: string; peran: string }[] | null
}
interface Material {
  id: number
  nama_file: string
  ukuran: number
  nama_pengunggah: string | null
}
interface Detail {
  id: number
  nama_proyek: string
  kode_proyek: string
  pic_nama: string | null
  progres: number
  status: string
  phases: Phase[] | null
  materials: Material[] | null
}

export default function ProjectDetail() {
  const { id } = useParams()
  const { can } = useAuth()
  const qc = useQueryClient()
  const key = ['project', id]
  const q = useQuery({ queryKey: key, queryFn: () => get<Detail>(`/api/projects/${id}`) })
  const up = useMutation({
    mutationFn: (f: File) => upload(`/api/projects/${id}/materials`, 'file', f),
    onSuccess: () => qc.invalidateQueries({ queryKey: key }),
    onError: (e) => alert(errorMessage(e)),
  })
  const delMat = useMutation({
    mutationFn: (mid: number) => send('delete', `/api/projects/${id}/materials/${mid}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: key }),
  })
  const delPhase = useMutation({
    mutationFn: (pid: number) => send('delete', `/api/projects/${id}/phases/${pid}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: key }),
  })

  if (q.isLoading) return <Spinner />
  if (q.isError || !q.data) return <ErrorBox msg={errorMessage(q.error)} />
  const d = q.data

  return (
    <div className="space-y-4">
      <PageHeader title={d.nama_proyek} subtitle={`${d.kode_proyek} · PIC ${d.pic_nama ?? '-'}`} actions={<Link to="/project" className="text-sm underline">‹ Kembali</Link>} />
      <div className="grid gap-4 sm:grid-cols-3">
        <Stat label="Progres" value={`${d.progres}%`} />
        <Stat label="Fase" value={d.phases?.length ?? 0} />
        <Stat label="Status" value={label(d.status)} />
      </div>
      <Card>
        <h3 className="mb-3 font-semibold">Fase Proyek</h3>
        {(d.phases ?? []).length === 0 && <p className="text-sm text-slate-500">Belum ada fase.</p>}
        <div className="space-y-3">
          {(d.phases ?? []).map((p) => (
            <div key={p.id} className="rounded-lg border p-3 text-sm">
              <div className="flex items-center justify-between">
                <div className="font-medium">{p.urutan}. {p.nama_phase}</div>
                <div className="flex items-center gap-2">
                  <Badge tone={p.status}>{label(p.status)}</Badge>
                  {can('manajemen_project', 'hapus') && (
                    <button className="text-xs text-red-600 hover:underline" onClick={() => confirm('Hapus fase ini?') && delPhase.mutate(p.id)}>Hapus</button>
                  )}
                </div>
              </div>
              <div className="text-xs text-slate-500">{tgl(p.tanggal_mulai)} – {tgl(p.tanggal_selesai)}</div>
              <div className="mt-1 text-slate-600">{(p.anggota ?? []).map((a) => `${a.nama} (${a.peran})`).join(', ') || 'Belum ada anggota'}</div>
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
            <span>{m.nama_file} <span className="text-xs text-slate-400">({Math.round(m.ukuran / 1024)} KB)</span></span>
            <span className="flex gap-3">
              <Button variant="ghost" onClick={() => download(`/api/projects/${id}/materials/${m.id}/download`, m.nama_file)}>Unduh</Button>
              {can('manajemen_project', 'hapus') && <button className="text-xs text-red-600 hover:underline" onClick={() => delMat.mutate(m.id)}>Hapus</button>}
            </span>
          </div>
        ))}
      </Card>
    </div>
  )
}
