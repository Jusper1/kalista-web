import { Fragment, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { errorMessage, get, getList } from '@/lib/api'
import { useAuth } from '@/auth/AuthContext'
import { Avatar, Badge, Button, Card, Empty, ErrorBox, Input, PageHeader, Select, Spinner, Stat } from '@/components/ui'
import { EditProjectModal } from '@/components/ProjectModals'
import { label, tgl } from '@/lib/format'

interface Proyek {
  id: number
  kode_proyek: string
  nama_proyek: string
  klien_unit: string | null
  pic_id: number | null
  pic_nama: string | null
  deskripsi: string | null
  tanggal_mulai: string | null
  tanggal_selesai: string | null
  progres: number
  status: string
}
interface Phase {
  id: number
  urutan: number
  nama_phase: string
  tanggal_mulai: string | null
  tanggal_selesai: string | null
  status: string
  anggota: { user_id: number; nama: string; peran: string }[] | null
}

const SELESAI = ['selesai', 'diarsipkan']

function Phases({ id }: { id: number }) {
  const q = useQuery({ queryKey: ['project', String(id)], queryFn: () => get<{ phases: Phase[] | null }>(`/api/projects/${id}`) })
  if (q.isLoading) return <Spinner />
  if (q.isError) return <ErrorBox msg={errorMessage(q.error)} />
  const phases = q.data?.phases ?? []
  if (phases.length === 0) return <p className="px-4 py-3 text-sm text-slate-500">Belum ada fase.</p>
  const peran = [...new Set(phases.flatMap((p) => (p.anggota ?? []).map((a) => a.peran)))]
  return (
    <table className="w-full text-left text-sm">
      <thead className="text-slate-500">
        <tr>
          <th className="px-3 py-2">Phase</th><th className="px-3 py-2">Tanggal</th><th className="px-3 py-2">Status</th>
          {peran.map((r) => <th key={r} className="px-3 py-2">{r}</th>)}
        </tr>
      </thead>
      <tbody>
        {phases.map((p) => (
          <tr key={p.id} className="border-t">
            <td className="px-3 py-2"><div className="font-medium">Phase {p.urutan}</div><div className="text-xs text-slate-500">{p.nama_phase}</div></td>
            <td className="px-3 py-2 text-xs">{tgl(p.tanggal_mulai)} – {tgl(p.tanggal_selesai)}</td>
            <td className="px-3 py-2"><Badge tone={p.status === 'berjalan' ? 'dikerjakan' : p.status}>{label(p.status)}</Badge></td>
            {peran.map((r) => {
              const orang = (p.anggota ?? []).filter((a) => a.peran === r)
              return (
                <td key={r} className="px-3 py-2">
                  {orang.length === 0 ? <span className="text-xs text-slate-400">Belum ada</span> : (
                    <div className="space-y-1">{orang.map((a) => <div key={a.user_id} className="flex items-center gap-1.5 text-xs"><Avatar nama={a.nama} />{a.nama}</div>)}</div>
                  )}
                </td>
              )
            })}
          </tr>
        ))}
      </tbody>
    </table>
  )
}

export default function ProjectList() {
  const nav = useNavigate()
  const { me, can } = useAuth()
  const [q, setQ] = useState('')
  const [status, setStatus] = useState('')
  const [pm, setPm] = useState('')
  const [urut, setUrut] = useState('deadline')
  const [open, setOpen] = useState<number | null>(null)
  const [edit, setEdit] = useState<Proyek | null>(null)

  const list = useQuery({ queryKey: ['project-list'], queryFn: () => getList<Proyek>('/api/proyek', { per_page: 100 }) })
  const all = list.data?.data ?? []
  const today = new Date().toISOString().slice(0, 10)
  const in14 = new Date(Date.now() + 14 * 864e5).toISOString().slice(0, 10)

  const stats = {
    berjalan: all.filter((p) => p.status === 'berjalan').length,
    mendekati: all.filter((p) => !SELESAI.includes(p.status) && p.tanggal_selesai && p.tanggal_selesai >= today && p.tanggal_selesai <= in14).length,
    selesai: all.filter((p) => p.status === 'selesai').length,
  }
  const pmList = [...new Set(all.map((p) => p.pic_nama).filter(Boolean))] as string[]

  const rows = useMemo(() => {
    const f = all.filter(
      (p) =>
        (!status || p.status === status) && (!pm || p.pic_nama === pm) &&
        (!q || `${p.nama_proyek} ${p.klien_unit ?? ''} ${p.pic_nama ?? ''}`.toLowerCase().includes(q.toLowerCase())),
    )
    const cmp: Record<string, (a: Proyek, b: Proyek) => number> = {
      deadline: (a, b) => (a.tanggal_selesai ?? '9999').localeCompare(b.tanggal_selesai ?? '9999'),
      progres: (a, b) => b.progres - a.progres,
      nama: (a, b) => a.nama_proyek.localeCompare(b.nama_proyek),
    }
    return [...f].sort(cmp[urut])
  }, [all, q, status, pm, urut])

  return (
    <div className="space-y-4">
      <PageHeader
        title="Manajemen Project"
        subtitle={`${me?.name ?? ''}, ${me?.jabatan ?? ''}`}
        actions={can('manajemen_project', 'buat') && <Button variant="ghost" className="!text-brand" onClick={() => nav('/project/baru')}>+ Buat Project</Button>}
      />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Total Project" value={all.length} />
        <Stat label="Project Berjalan" value={stats.berjalan} />
        <Stat label="Mendekati Deadline (14 hari)" value={stats.mendekati} />
        <Stat label="Project Selesai" value={stats.selesai} />
      </div>
      <Card>
        <h2 className="mb-3 font-semibold">Daftar Project</h2>
        <div className="mb-3 flex flex-wrap gap-2">
          <Input className="!w-60" placeholder="Cari nama project…" value={q} onChange={(e) => setQ(e.target.value)} />
          <Select className="!w-auto" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">Semua status</option>
            {['draft', 'persiapan', 'berjalan', 'selesai', 'diarsipkan'].map((s) => <option key={s} value={s}>{label(s)}</option>)}
          </Select>
          <Select className="!w-auto" value={pm} onChange={(e) => setPm(e.target.value)}>
            <option value="">Semua PM</option>
            {pmList.map((n) => <option key={n}>{n}</option>)}
          </Select>
          <Select className="!w-auto" value={urut} onChange={(e) => setUrut(e.target.value)}>
            <option value="deadline">Urutkan: Deadline terdekat</option>
            <option value="progres">Urutkan: Progres tertinggi</option>
            <option value="nama">Urutkan: Nama</option>
          </Select>
        </div>
        {list.isLoading && <Spinner />}
        {list.isError && <ErrorBox msg={errorMessage(list.error)} />}
        {list.data && rows.length === 0 && <Empty>Tidak ada project yang cocok.</Empty>}
        {rows.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-slate-500">
                <tr><th className="w-8" /><th className="px-3 py-2">Project</th><th className="px-3 py-2">Project manager</th><th className="px-3 py-2">Timeline</th><th className="px-3 py-2">Progres</th><th className="px-3 py-2">Status</th><th /></tr>
              </thead>
              <tbody>
                {rows.map((p) => (
                  <Fragment key={p.id}>
                    <tr className="border-t">
                      <td className="px-2"><button aria-label="Buka fase" onClick={() => setOpen(open === p.id ? null : p.id)} className="text-slate-400 hover:text-slate-700">{open === p.id ? '▾' : '▸'}</button></td>
                      <td className="px-3 py-2"><button className="text-left font-medium hover:text-brand hover:underline" onClick={() => nav(`/project/${p.id}`)}>{p.nama_proyek}</button><div className="text-xs text-slate-500">{p.klien_unit ?? p.kode_proyek}</div></td>
                      <td className="px-3 py-2">{p.pic_nama ? <span className="flex items-center gap-1.5"><Avatar nama={p.pic_nama} />{p.pic_nama}</span> : '—'}</td>
                      <td className="px-3 py-2 text-xs">{tgl(p.tanggal_mulai)} s.d. {tgl(p.tanggal_selesai)}</td>
                      <td className="px-3 py-2">
                        <div className="flex items-center gap-2"><div className="h-1.5 w-20 rounded bg-slate-100"><div className="h-1.5 rounded bg-brand" style={{ width: `${p.progres}%` }} /></div><span className="text-xs">{p.progres}%</span></div>
                      </td>
                      <td className="px-3 py-2"><Badge tone={p.status === 'berjalan' ? 'dikerjakan' : p.status}>{label(p.status)}</Badge></td>
                      <td className="space-x-3 whitespace-nowrap px-3 py-2 text-right"><button className="text-xs text-brand hover:underline" onClick={() => nav(`/project/${p.id}`)}>Detail</button>{can('manajemen_project', 'ubah') && <button className="text-xs text-brand hover:underline" onClick={() => setEdit(p)}>Ubah</button>}</td>
                    </tr>
                    {open === p.id && <tr className="bg-slate-50"><td /><td colSpan={6} className="pb-3"><Phases id={p.id} /></td></tr>}
                  </Fragment>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="pt-3 text-xs text-slate-500">Menampilkan {rows.length} project</p>
      </Card>
      {edit && <EditProjectModal proyek={edit} onClose={() => setEdit(null)} />}
    </div>
  )
}