import { useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { errorMessage, send, upload } from '@/lib/api'
import { useOptions } from '@/api/options'
import { Button, Card, ErrorBox, Field, Input, PageHeader, Select, Textarea } from '@/components/ui'

const PERAN = ['UI/UX', 'Frontend', 'Backend', 'QA']

interface PhaseDraft {
  nama: string
  mulai: string
  selesai: string
  anggota: Record<string, number[]> // peran -> user_id[]
}
const kosong = (): PhaseDraft => ({ nama: '', mulai: '', selesai: '', anggota: {} })

function minggu(a: string, b: string) {
  if (!a || !b) return 0
  return Math.max(0, Math.ceil((new Date(b).getTime() - new Date(a).getTime()) / (7 * 864e5)))
}

export default function ProjectForm() {
  const nav = useNavigate()
  const users = useOptions('users')
  const nama = (id: number) => String(users.data?.find((u) => u.id === id)?.name ?? `#${id}`)

  const [f, setF] = useState({ nama_proyek: '', klien_unit: '', pic_id: '', deskripsi: '', tanggal_mulai: '', tanggal_selesai: '' })
  const [phases, setPhases] = useState<PhaseDraft[]>([kosong()])
  const [files, setFiles] = useState<File[]>([])
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const [createdId, setCreatedId] = useState<number | null>(null)
  // Penghitung langkah yang sudah sukses, supaya percobaan ulang tidak membuat fase atau materi ganda.
  const done = useRef({ phases: 0, files: 0 })

  const setPhase = (i: number, patch: Partial<PhaseDraft>) => setPhases((p) => p.map((x, j) => (j === i ? { ...x, ...patch } : x)))
  const addMember = (i: number, peran: string, uid: number) =>
    setPhase(i, { anggota: { ...phases[i]!.anggota, [peran]: [...new Set([...(phases[i]!.anggota[peran] ?? []), uid])] } })
  const delMember = (i: number, peran: string, uid: number) =>
    setPhase(i, { anggota: { ...phases[i]!.anggota, [peran]: (phases[i]!.anggota[peran] ?? []).filter((x) => x !== uid) } })

  const unik = new Set(phases.flatMap((p) => Object.values(p.anggota).flat()))

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setErr('')
    setBusy(true)
    try {
      let id = createdId
      if (!id) {
        const p = await send<{ id: number }>('post', '/api/proyek', {
          nama_proyek: f.nama_proyek.trim(),
          klien_unit: f.klien_unit.trim() || null,
          deskripsi: f.deskripsi.trim() || null,
          pic_id: f.pic_id ? Number(f.pic_id) : null,
          tanggal_mulai: f.tanggal_mulai || null,
          tanggal_selesai: f.tanggal_selesai || null,
          status: 'persiapan',
        })
        id = p.id
        setCreatedId(id)
      }
      const valid = phases.filter((p) => p.nama.trim())
      for (const [i, p] of valid.entries()) {
        if (i < done.current.phases) continue
        await send('post', `/api/projects/${id}/phases`, {
          urutan: i + 1,
          nama_phase: p.nama.trim(),
          tanggal_mulai: p.mulai || null,
          tanggal_selesai: p.selesai || null,
          status: 'belum_mulai',
          anggota: Object.entries(p.anggota).flatMap(([peran, ids]) => ids.map((user_id) => ({ user_id, peran }))),
        })
        done.current.phases = i + 1
      }
      for (const [i, file] of files.entries()) {
        if (i < done.current.files) continue
        await upload(`/api/projects/${id}/materials`, 'file', file)
        done.current.files = i + 1
      }
      nav(`/project/${id}`)
    } catch (e) {
      setErr(errorMessage(e))
      setBusy(false)
    }
  }

  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value })

  return (
    <form onSubmit={submit} className="space-y-4">
      <PageHeader
        title="Buat Project"
        subtitle="Isi detail, bagi phase, lalu assign anggota"
        actions={<Link to="/project" className="rounded-lg bg-white/15 px-3 py-2 text-sm hover:bg-white/25">← Kembali ke daftar</Link>}
      />
      {err && (
        <ErrorBox msg={createdId ? `${err}. Project sudah dibuat; kirim lagi untuk melanjutkan sisanya, atau buka detail project.` : err} />
      )}
      <div className="grid gap-4 lg:grid-cols-[1fr_300px]">
        <div className="space-y-4">
          <Card className="space-y-3">
            <div><h2 className="font-semibold">Informasi project</h2><p className="text-xs text-slate-500">Data dasar yang tampil di daftar project</p></div>
            <Field label="Nama project *"><Input value={f.nama_proyek} onChange={set('nama_proyek')} required disabled={!!createdId} /></Field>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Klien atau unit"><Input value={f.klien_unit} onChange={set('klien_unit')} disabled={!!createdId} /></Field>
              <Field label="Project manager">
                <Select value={f.pic_id} onChange={set('pic_id')} disabled={!!createdId}>
                  <option value="">— Pilih —</option>
                  {users.data?.map((u) => <option key={u.id} value={u.id}>{String(u.name)}</option>)}
                </Select>
              </Field>
            </div>
            <Field label="Deskripsi"><Textarea rows={3} value={f.deskripsi} onChange={set('deskripsi')} disabled={!!createdId} /></Field>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Mulai"><Input type="date" value={f.tanggal_mulai} onChange={set('tanggal_mulai')} disabled={!!createdId} /></Field>
              <Field label="Target selesai"><Input type="date" value={f.tanggal_selesai} onChange={set('tanggal_selesai')} disabled={!!createdId} /></Field>
            </div>
          </Card>

          <Card className="space-y-3">
            <div><h2 className="font-semibold">Materi project</h2><p className="text-xs text-slate-500">Unggah PPT kickoff atau proposal supaya tim punya acuan yang sama</p></div>
            <label className="block cursor-pointer rounded-xl border-2 border-dashed border-brand/40 bg-brand-soft/40 p-6 text-center text-sm text-slate-600">
              Klik untuk memilih file (PPT, PPTX, atau PDF)
              <input type="file" multiple className="hidden" accept=".ppt,.pptx,.pdf" onChange={(e) => { setFiles([...files, ...Array.from(e.target.files ?? [])]); e.target.value = '' }} />
            </label>
            {files.map((x, i) => (
              <div key={i} className="flex items-center justify-between rounded-lg border px-3 py-2 text-sm">
                <span>{x.name} <span className="text-xs text-slate-400">({Math.round(x.size / 1024)} KB)</span></span>
                <button type="button" className="text-slate-400 hover:text-red-600" onClick={() => setFiles(files.filter((_, j) => j !== i))}>✕</button>
              </div>
            ))}
          </Card>

          <Card className="space-y-4">
            <div className="flex items-center justify-between">
              <div><h2 className="font-semibold">Phase dan tim</h2><p className="text-xs text-slate-500">Bagi project per phase, lalu tentukan siapa yang pegang tiap peran</p></div>
              <Button type="button" variant="ghost" onClick={() => setPhases([...phases, kosong()])}>+ Tambah phase</Button>
            </div>
            {phases.map((p, i) => (
              <div key={i} className="space-y-3 rounded-xl border p-3">
                <div className="flex items-center justify-between">
                  <b className="text-sm">Phase {i + 1}</b>
                  {phases.length > 1 && <button type="button" className="text-xs text-red-600 hover:underline" onClick={() => setPhases(phases.filter((_, j) => j !== i))}>Hapus phase</button>}
                </div>
                <div className="grid gap-3 sm:grid-cols-3">
                  <Field label="Nama phase"><Input value={p.nama} onChange={(e) => setPhase(i, { nama: e.target.value })} placeholder="Desain UI/UX dan arsitektur" /></Field>
                  <Field label="Mulai"><Input type="date" value={p.mulai} onChange={(e) => setPhase(i, { mulai: e.target.value })} /></Field>
                  <Field label="Selesai"><Input type="date" value={p.selesai} onChange={(e) => setPhase(i, { selesai: e.target.value })} /></Field>
                </div>
                <div className="space-y-2">
                  <div className="text-sm font-medium text-slate-700">Tim per peran</div>
                  {PERAN.map((peran) => (
                    <div key={peran} className="flex flex-wrap items-center gap-2 rounded-lg border px-2 py-1.5">
                      <span className="w-20 text-xs font-medium text-slate-500">{peran}</span>
                      {(p.anggota[peran] ?? []).map((uid) => (
                        <span key={uid} className="inline-flex items-center gap-1 rounded-full bg-brand-soft px-2 py-0.5 text-xs text-brand">
                          {nama(uid)}
                          <button type="button" aria-label="Hapus" onClick={() => delMember(i, peran, uid)}>✕</button>
                        </span>
                      ))}
                      <select
                        className="min-w-32 flex-1 bg-transparent text-xs outline-none"
                        value=""
                        onChange={(e) => e.target.value && addMember(i, peran, Number(e.target.value))}
                      >
                        <option value="">Tambah anggota…</option>
                        {users.data?.filter((u) => !(p.anggota[peran] ?? []).includes(u.id)).map((u) => <option key={u.id} value={u.id}>{String(u.name)}</option>)}
                      </select>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </Card>
        </div>

        <div className="space-y-4">
          <Card>
            <h2 className="mb-3 font-semibold">Ringkasan</h2>
            <dl className="space-y-2 text-sm">
              {[
                ['Durasi', `${minggu(f.tanggal_mulai, f.tanggal_selesai)} minggu`],
                ['Phase', `${phases.filter((p) => p.nama.trim()).length} phase`],
                ['Anggota', `${unik.size} orang`],
                ['Materi', `${files.length} file`],
              ].map(([k, v]) => <div key={k} className="flex justify-between"><dt className="text-slate-500">{k}</dt><dd className="font-medium">{v}</dd></div>)}
            </dl>
          </Card>
          <Button className="w-full" disabled={busy}>{busy ? 'Menyimpan…' : createdId ? 'Lanjutkan simpan' : 'Simpan project'}</Button>
        </div>
      </div>
    </form>
  )
}