import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { errorMessage, get, getList, send, upload } from '@/lib/api'
import { Badge, Button, Card, ErrorBox, Field, Input, PageHeader, Select, Spinner, Textarea } from '@/components/ui'
import { iso } from '@/lib/format'
import { STATUS_WFH, jamKerja, hariTgl } from '@/lib/wfh'
import type { Persetujuan, WfhRow } from '@/lib/wfh'

interface Aktivitas {
  task_id: string
  jam_mulai: string
  jam_selesai: string
  deskripsi: string
  status_aktivitas: string
}
interface Detail extends WfhRow {
  kendala: string | null
  rencana_besok: string | null
  aktivitas: { task_id: number | null; jam_mulai: string; jam_selesai: string; deskripsi: string; status_aktivitas: string }[]
  lampiran: { id: number; nama_file: string; ukuran: number }[]
}

const baru = (): Aktivitas => ({ task_id: '', jam_mulai: '09:00', jam_selesai: '10:00', deskripsi: '', status_aktivitas: 'selesai' })
const EXT_OK = ['pdf', 'jpg', 'jpeg', 'png']
const MAKS = 5 << 20

export default function WfhForm() {
  const { id: editId } = useParams()
  const nav = useNavigate()
  const qc = useQueryClient()

  const [f, setF] = useState({ tanggal: iso(new Date()), jam_mulai: '08:00', jam_selesai: '17:00', lokasi_kerja: '', kendala: '', rencana_besok: '' })
  const [akt, setAkt] = useState<Aktivitas[]>([baru()])
  const [files, setFiles] = useState<File[]>([])
  const [lama, setLama] = useState<Detail['lampiran']>([])
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const [createdId, setCreatedId] = useState<number | null>(null)
  const uploaded = useRef(0) // jumlah file baru yang sudah terunggah (aman untuk coba ulang)
  const loaded = useRef(false)

  const tugas = useQuery({
    queryKey: ['tugas-wfh'],
    queryFn: () => getList<{ id: number; judul: string }>('/api/tugas', { peran: 'penerima', per_page: 100, urut: 'terbaru' }),
  })
  const atasan = useQuery({ queryKey: ['wfh-atasan'], queryFn: () => get<{ alur: Persetujuan[]; pesan: string }>('/api/wfh/atasan') })
  const ttd = useQuery({ queryKey: ['tanda-tangan'], queryFn: () => get<{ ada: boolean }>('/api/me/tanda-tangan') })
  const riwayat = useQuery({ queryKey: ['wfh-riwayat'], queryFn: () => getList<WfhRow>('/api/wfh', { per_page: 5 }) })
  const detail = useQuery({ queryKey: ['wfh', editId], queryFn: () => get<Detail>(`/api/wfh/${editId}`), enabled: !!editId })

  // Isi form dari laporan yang sedang diedit (sekali saja).
  useEffect(() => {
    const d = detail.data
    if (!d || loaded.current) return
    loaded.current = true
    setF({ tanggal: d.tanggal, jam_mulai: d.jam_mulai, jam_selesai: d.jam_selesai, lokasi_kerja: d.lokasi_kerja ?? '', kendala: d.kendala ?? '', rencana_besok: d.rencana_besok ?? '' })
    setAkt(d.aktivitas.length ? d.aktivitas.map((a) => ({ ...a, task_id: a.task_id ? String(a.task_id) : '' })) : [baru()])
    setLama(d.lampiran)
  }, [detail.data])

  const rid = editId ? Number(editId) : createdId
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value })
  const setA = (i: number, patch: Partial<Aktivitas>) => setAkt(akt.map((a, j) => (j === i ? { ...a, ...patch } : a)))

  const tambahFile = (list: FileList | null) => {
    const masuk: File[] = []
    for (const file of Array.from(list ?? [])) {
      const ext = file.name.split('.').pop()?.toLowerCase() ?? ''
      if (!EXT_OK.includes(ext)) return setErr(`${file.name}: hanya PDF, JPG, atau PNG`)
      if (file.size > MAKS) return setErr(`${file.name}: ukuran maksimal 5 MB`)
      masuk.push(file)
    }
    setErr('')
    setFiles([...files, ...masuk])
  }

  const hapusLama = async (aid: number) => {
    if (!rid || !confirm('Hapus lampiran ini?')) return
    try {
      await send('delete', `/api/wfh/${rid}/attachments/${aid}`)
      setLama(lama.filter((x) => x.id !== aid))
    } catch (e) {
      setErr(errorMessage(e))
    }
  }

  const simpan = async (kirim: boolean) => {
    setErr('')
    if (kirim && !ttd.data?.ada) return setErr('Unggah tanda tangan di halaman Profil dulu sebelum mengirim laporan.')
    if (kirim && (atasan.data?.alur.length ?? 0) === 0) return setErr(atasan.data?.pesan || 'Atasan penerima laporan belum diatur.')
    setBusy(true)
    try {
      const payload = {
        ...f,
        lokasi_kerja: f.lokasi_kerja.trim(),
        kendala: f.kendala.trim() || null,
        rencana_besok: f.rencana_besok.trim() || null,
        aktivitas: akt
          .filter((a) => a.deskripsi.trim())
          .map((a) => ({ ...a, task_id: a.task_id ? Number(a.task_id) : null, deskripsi: a.deskripsi.trim() })),
      }
      let id = rid
      if (id) await send('put', `/api/wfh/${id}`, payload)
      else {
        const r = await send<{ id: number }>('post', '/api/wfh', payload)
        id = r.id
        setCreatedId(id)
      }
      for (const [i, file] of files.entries()) {
        if (i < uploaded.current) continue
        await upload(`/api/wfh/${id}/attachments`, 'file', file)
        uploaded.current = i + 1
      }
      if (kirim) await send('post', `/api/wfh/${id}/submit`)
      qc.invalidateQueries({ queryKey: ['wfh'] })
      qc.invalidateQueries({ queryKey: ['wfh-riwayat'] })
      qc.invalidateQueries({ queryKey: ['resource', '/api/wfh'] })
      nav(`/wfh/${id}`)
    } catch (e) {
      setErr(errorMessage(e))
      setBusy(false)
    }
  }
  const submit = (e: FormEvent) => {
    e.preventDefault()
    simpan(true)
  }

  if (editId && detail.isLoading) return <Spinner />
  if (editId && detail.isError) return <ErrorBox msg={errorMessage(detail.error)} />
  const status = detail.data?.status ?? 'draft'

  return (
    <form onSubmit={submit} className="space-y-4">
      <PageHeader
        title="Laporan Work From Home"
        subtitle="Isi laporan pekerjaan harian selama WFH"
        actions={<Link to="/wfh" className="rounded-lg bg-white/15 px-3 py-2 text-sm hover:bg-white/25">← Kembali ke riwayat</Link>}
      />
      {err && <ErrorBox msg={err} />}
      {status === 'perlu_revisi' && detail.data?.persetujuan?.some((p) => p.catatan) && (
        <div className="rounded-lg bg-orange-50 px-3 py-2 text-sm text-orange-800">
          <b>Catatan revisi:</b> {detail.data.persetujuan.find((p) => p.status === 'perlu_revisi')?.catatan}
        </div>
      )}
      <div className="grid gap-4 lg:grid-cols-[1fr_300px]">
        <div className="space-y-4">
          <Card className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold">Form Laporan WFH</h2>
              <Badge tone={status}>{STATUS_WFH[status] ?? status}</Badge>
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <Field label="Tanggal *"><Input type="date" value={f.tanggal} onChange={set('tanggal')} required /></Field>
              <Field label="Jam mulai *"><Input type="time" value={f.jam_mulai} onChange={set('jam_mulai')} required /></Field>
              <Field label="Jam selesai *"><Input type="time" value={f.jam_selesai} onChange={set('jam_selesai')} required /></Field>
            </div>
            <Field label="Lokasi kerja *"><Input value={f.lokasi_kerja} onChange={set('lokasi_kerja')} placeholder="Rumah, Bekasi" required /></Field>
            <Field label="Atasan penerima laporan" hint="Ditentukan otomatis dari data karyawan, laporan diperiksa berurutan">
              {atasan.isLoading ? <Spinner /> : atasan.data && atasan.data.alur.length > 0 ? (
                <div className="flex flex-wrap items-center gap-2 rounded-lg border bg-slate-50 px-3 py-2 text-sm">
                  {atasan.data.alur.map((a, i) => (
                    <span key={a.urutan} className="flex items-center gap-2">
                      {i > 0 && <span className="text-slate-400">→</span>}
                      <span><b>{a.approver_nama}</b> <span className="text-xs text-slate-500">{a.jabatan_approver}</span></span>
                    </span>
                  ))}
                </div>
              ) : (
                <div className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">{atasan.data?.pesan || 'Atasan belum diatur. Hubungi Admin IT.'}</div>
              )}
            </Field>
          </Card>

          <Card className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold">Aktivitas Pekerjaan</h2>
              <Button type="button" variant="ghost" onClick={() => setAkt([...akt, baru()])}>+ Tambah aktivitas</Button>
            </div>
            {akt.map((a, i) => (
              <div key={i} className="space-y-2 rounded-xl border p-3">
                <div className="grid gap-2 sm:grid-cols-[110px_110px_1fr_auto]">
                  <Input type="time" value={a.jam_mulai} onChange={(e) => setA(i, { jam_mulai: e.target.value })} />
                  <Input type="time" value={a.jam_selesai} onChange={(e) => setA(i, { jam_selesai: e.target.value })} />
                  <Select value={a.status_aktivitas} onChange={(e) => setA(i, { status_aktivitas: e.target.value })}>
                    <option value="selesai">Selesai</option>
                    <option value="dikerjakan">Dikerjakan</option>
                    <option value="belum_selesai">Belum selesai</option>
                  </Select>
                  {akt.length > 1 && <button type="button" aria-label="Hapus aktivitas" className="text-slate-400 hover:text-red-600" onClick={() => setAkt(akt.filter((_, j) => j !== i))}>✕</button>}
                </div>
                <Textarea rows={2} placeholder="Apa yang dikerjakan" value={a.deskripsi} onChange={(e) => setA(i, { deskripsi: e.target.value })} />
                <Field label="Tugas terkait">
                  <Select value={a.task_id} onChange={(e) => setA(i, { task_id: e.target.value })}>
                    <option value="">Tidak terkait tugas</option>
                    {tugas.data?.data.map((t) => <option key={t.id} value={t.id}>{t.judul}</option>)}
                  </Select>
                </Field>
              </div>
            ))}
          </Card>

          <Card className="grid gap-3 sm:grid-cols-2">
            <Field label="Kendala"><Textarea rows={3} placeholder="Tuliskan kendala selama bekerja" value={f.kendala} onChange={set('kendala')} /></Field>
            <Field label="Rencana besok"><Textarea rows={3} placeholder="Tuliskan rencana pekerjaan berikutnya" value={f.rencana_besok} onChange={set('rencana_besok')} /></Field>
          </Card>

          <Card className="space-y-3">
            <div><h2 className="font-semibold">Lampiran Bukti Kerja</h2><p className="text-xs text-slate-500">PDF, JPG, PNG, maks. 5 MB per file</p></div>
            <label className="block cursor-pointer rounded-xl border-2 border-dashed border-brand/40 bg-brand-soft/40 p-6 text-center text-sm text-slate-600">
              Upload foto atau dokumen
              <input type="file" multiple accept=".pdf,.jpg,.jpeg,.png" className="hidden" onChange={(e) => { tambahFile(e.target.files); e.target.value = '' }} />
            </label>
            {lama.map((x) => (
              <div key={x.id} className="flex items-center justify-between rounded-lg border px-3 py-2 text-sm">
                <span>{x.nama_file} <span className="text-xs text-slate-400">({Math.round(x.ukuran / 1024)} KB, tersimpan)</span></span>
                <button type="button" className="text-xs text-red-600 hover:underline" onClick={() => hapusLama(x.id)}>Hapus</button>
              </div>
            ))}
            {files.map((x, i) => (
              <div key={i} className="flex items-center justify-between rounded-lg border px-3 py-2 text-sm">
                <span>{x.name} <span className="text-xs text-slate-400">({Math.round(x.size / 1024)} KB)</span></span>
                <button type="button" aria-label="Batalkan" className="text-slate-400 hover:text-red-600" onClick={() => setFiles(files.filter((_, j) => j !== i))}>✕</button>
              </div>
            ))}
          </Card>

          {ttd.data && !ttd.data.ada && (
            <div className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">
              Kamu belum punya tanda tangan. <Link to="/profil" className="font-medium underline">Unggah di Profil</Link> sebelum mengirim laporan. Draft tetap bisa disimpan.
            </div>
          )}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" disabled={busy} onClick={() => simpan(false)}>Simpan Draft</Button>
            <Button disabled={busy}>{busy ? 'Menyimpan…' : 'Kirim Laporan'}</Button>
          </div>
        </div>

        <Card className="h-fit">
          <h2 className="mb-3 font-semibold">Riwayat Laporan</h2>
          {riwayat.isLoading && <Spinner />}
          {riwayat.data?.data.length === 0 && <p className="text-sm text-slate-500">Belum ada laporan.</p>}
          <div className="divide-y">
            {riwayat.data?.data.map((r) => (
              <Link key={r.id} to={`/wfh/${r.id}`} className="block py-2.5 text-sm hover:bg-slate-50">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium">{hariTgl(r.tanggal)}</span>
                  <Badge tone={r.status}>{STATUS_WFH[r.status] ?? r.status}</Badge>
                </div>
                <div className="text-xs text-slate-500">{jamKerja(r.jam_mulai, r.jam_selesai)}, {r.jumlah_aktivitas} aktivitas</div>
              </Link>
            ))}
          </div>
        </Card>
      </div>
    </form>
  )
}