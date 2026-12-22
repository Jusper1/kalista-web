import { useMemo, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { errorMessage, get, getList, send, upload } from '@/lib/api'
import { useAuth } from '@/auth/AuthContext'
import { useBlobUrl } from '@/components/useBlobUrl'
import { Avatar, Button, ErrorBox, Field, Input, Notice, PageHeader, Select, Spinner, Textarea } from '@/components/ui'
import { Icon } from '@/components/icons'
import FileDrop from '@/components/FileDrop'
import { iso, namaBulan, tglPanjang } from '@/lib/format'
import { OPSI_JAM } from '@/lib/jadwal'
import { STATUS_WFH, peranSingkat } from '@/lib/wfh'
import type { Persetujuan, WfhRow } from '@/lib/wfh'

interface Aktivitas { task_id: string; jam_mulai: string; jam_selesai: string; deskripsi: string; status_aktivitas: string }
interface Detail extends WfhRow {
  kendala: string | null
  rencana_besok: string | null
  aktivitas: { task_id: number | null; jam_mulai: string; jam_selesai: string; deskripsi: string; status_aktivitas: string }[]
  lampiran: { id: number; nama_file: string; ukuran: number }[]
}

const baru = (): Aktivitas => ({ task_id: '', jam_mulai: '09:00', jam_selesai: '10:00', deskripsi: '', status_aktivitas: 'selesai' })
const EXT_OK = ['.pdf', '.jpg', '.jpeg', '.png']
const MAKS = 5 << 20
const menitDari = (t: string) => {
  const [h, m] = t.split(':').map(Number)
  return (h ?? 0) * 60 + (m ?? 0)
}
const opsiJam = (v: string) => (OPSI_JAM.includes(v) ? OPSI_JAM : [...OPSI_JAM, v].sort())
const ukuran = (b: number) => (b >= 1048576 ? `${(b / 1048576).toLocaleString('id-ID', { maximumFractionDigits: 1 })} MB` : `${Math.max(1, Math.round(b / 1024))} KB`)
const WARNA_STATUS: Record<string, string> = { selesai: 'bg-[#d6efec] text-[#00666b]', dikerjakan: 'bg-blue-100 text-blue-700', belum_selesai: 'bg-slate-100 text-slate-600' }

/** Wrapper: bila sedang mengedit, muat laporannya dulu supaya form langsung terisi. */
export default function WfhForm() {
  const { id } = useParams()
  const q = useQuery({ queryKey: ['wfh', id], queryFn: () => get<Detail>(`/api/wfh/${id}`), enabled: !!id })
  if (id && q.isLoading) return <Spinner />
  if (id && (q.isError || !q.data)) return <ErrorBox msg={errorMessage(q.error)} />
  return <Body key={id ?? 'baru'} d={q.data} />
}

function Body({ d }: { d?: Detail }) {
  const nav = useNavigate()
  const qc = useQueryClient()
  const { me } = useAuth()
  const editId = d?.id

  const [f, setF] = useState(() => ({
    tanggal: d?.tanggal ?? iso(new Date()), jam_mulai: d?.jam_mulai ?? '08:00', jam_selesai: d?.jam_selesai ?? '17:00',
    lokasi_kerja: d?.lokasi_kerja ?? '', kendala: d?.kendala ?? '', rencana_besok: d?.rencana_besok ?? '',
  }))
  const [akt, setAkt] = useState<Aktivitas[]>(() => (d?.aktivitas.length ? d.aktivitas.map((a) => ({ ...a, task_id: a.task_id ? String(a.task_id) : '' })) : [baru()]))
  const [files, setFiles] = useState<File[]>([])
  const [lama, setLama] = useState(d?.lampiran ?? [])
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const [createdId, setCreatedId] = useState<number | null>(null)
  const uploaded = useRef(0) // jumlah file baru yang sudah terunggah (aman untuk coba ulang)
  const [bulanIni] = useState(() => iso(new Date()).slice(0, 7))

  const tugas = useQuery({ queryKey: ['tugas-wfh'], queryFn: () => getList<{ id: number; judul: string }>('/api/tugas', { peran: 'penerima', per_page: 100, urut: 'terbaru' }) })
  const atasan = useQuery({ queryKey: ['wfh-atasan'], queryFn: () => get<{ alur: Persetujuan[]; pesan: string }>('/api/wfh/atasan') })
  const ttd = useQuery({ queryKey: ['tanda-tangan'], queryFn: () => get<{ ada: boolean }>('/api/me/tanda-tangan') })
  const bulan = useQuery({ queryKey: ['wfh', 'bulan-saya', bulanIni], queryFn: () => getList<WfhRow>('/api/wfh', { bulan: bulanIni, per_page: 100 }) })
  const gambar = useBlobUrl(ttd.data?.ada ? '/api/me/tanda-tangan/file' : null)

  const rid = editId ?? createdId
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value })
  const setA = (i: number, patch: Partial<Aktivitas>) => setAkt(akt.map((a, j) => (j === i ? { ...a, ...patch } : a)))

  const ringkas = useMemo(() => {
    const mine = (bulan.data?.data ?? []).filter((r) => r.user_id === me?.id)
    const menit = mine.map((r) => Math.max(0, menitDari(r.jam_selesai) - menitDari(r.jam_mulai)))
    const rata = menit.length ? menit.reduce((a, b) => a + b, 0) / menit.length / 60 : 0
    return { hari: mine.length, terkirim: mine.filter((r) => r.status !== 'draft').length, belum: mine.filter((r) => r.status === 'draft' || r.status === 'perlu_revisi').length, rata }
  }, [bulan.data, me?.id])
  const sudahHariIni = (bulan.data?.data ?? []).some((r) => r.user_id === me?.id && r.tanggal.slice(0, 10) === iso(new Date()) && r.status !== 'draft')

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
    if (!akt.some((a) => a.deskripsi.trim())) return setErr('Tambahkan minimal satu aktivitas pekerjaan')
    if (menitDari(f.jam_selesai) <= menitDari(f.jam_mulai)) return setErr('Jam selesai harus setelah jam mulai')
    setBusy(true)
    try {
      const payload = {
        ...f,
        lokasi_kerja: f.lokasi_kerja.trim(),
        kendala: f.kendala.trim() || null,
        rencana_besok: f.rencana_besok.trim() || null,
        aktivitas: akt.filter((a) => a.deskripsi.trim()).map((a) => ({ ...a, task_id: a.task_id ? Number(a.task_id) : null, deskripsi: a.deskripsi.trim() })),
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
      await qc.invalidateQueries({ queryKey: ['wfh'] })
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

  const status = d?.status ?? 'draft'
  const alur = atasan.data?.alur ?? []
  const kartu = 'rounded-2xl bg-slate-100/70 p-5'
  const dalam = 'rounded-xl bg-white shadow-sm ring-1 ring-slate-200/70'
  const catatanRevisi = d?.status === 'perlu_revisi' ? d.persetujuan?.find((p) => p.status === 'perlu_revisi')?.catatan : null

  return (
    <form onSubmit={submit}>
      <PageHeader
        title={editId ? 'Ubah Laporan WFH' : 'Buat Laporan WFH'}
        subtitle={<>Isi laporan pekerjaan harian selama WFH <span className="mx-1.5 opacity-60">•</span> {tglPanjang()}</>}
        actions={<Button type="button" variant="light" onClick={() => nav(editId ? `/wfh/${editId}` : '/wfh')}><Icon name="arrowLeft" size={16} /> Kembali ke riwayat</Button>}
      />
      {err && <div className="mb-4"><ErrorBox msg={err} /></div>}
      {catatanRevisi && <div className="mb-4"><Notice tone="warning" icon="alertTriangle"><b>Catatan revisi:</b> {catatanRevisi}</Notice></div>}

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_300px]">
        <section className={kartu}>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-[15px] font-semibold text-slate-800">Form Laporan WFH</h2>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-medium text-amber-700">
              <i className="h-1.5 w-1.5 rounded-full bg-amber-500" /> {editId ? (STATUS_WFH[status] ?? status) : sudahHariIni ? 'Sudah dikirim hari ini' : 'Belum dikirim hari ini'}
            </span>
          </div>
          <div className={dalam}>
            <div className="space-y-4 p-5">
              <h3 className="text-[15px] font-semibold text-slate-800">Informasi Kerja</h3>
              <div className="grid gap-3 sm:grid-cols-3">
                <Field label="Tanggal"><Input type="date" value={f.tanggal} onChange={set('tanggal')} required /></Field>
                <Field label="Jam Mulai"><Select value={f.jam_mulai} onChange={set('jam_mulai')}>{opsiJam(f.jam_mulai).map((j) => <option key={j}>{j}</option>)}</Select></Field>
                <Field label="Jam Selesai"><Select value={f.jam_selesai} onChange={set('jam_selesai')}>{opsiJam(f.jam_selesai).map((j) => <option key={j}>{j}</option>)}</Select></Field>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Lokasi Kerja"><Input value={f.lokasi_kerja} onChange={set('lokasi_kerja')} placeholder="mis. Rumah, Bekasi" required maxLength={255} /></Field>
                <Field label="Disetujui oleh">
                  <div className="flex min-h-[42px] items-center rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-700">
                    {atasan.isLoading ? 'Memuat…' : alur.length > 0 ? alur.map((a) => `${a.approver_nama} (${peranSingkat(a.jabatan_approver)})`).join(', lalu ') : <span className="text-amber-700">{atasan.data?.pesan || 'Atasan belum diatur. Hubungi Admin IT.'}</span>}
                  </div>
                </Field>
              </div>
            </div>

            <div className="space-y-3 border-t border-slate-100 p-5">
              <div className="flex items-start justify-between gap-3">
                <div><h3 className="text-[15px] font-semibold text-slate-800">Aktivitas Pekerjaan</h3><p className="text-xs text-slate-500">Catat apa saja yang dikerjakan, bisa dihubungkan ke tugas yang di-assign</p></div>
                <button type="button" onClick={() => setAkt([...akt, baru()])} className="inline-flex shrink-0 items-center gap-1 text-[13px] font-medium text-brand hover:underline"><Icon name="plus" size={14} /> Tambah Aktivitas</button>
              </div>
              {akt.map((a, i) => (
                <div key={i} className="grid items-start gap-3 rounded-xl bg-slate-50 p-3 sm:grid-cols-[210px_minmax(0,1fr)_128px_28px]">
                  <div className="inline-flex items-center gap-1.5 rounded-lg bg-white px-2 py-1.5 text-xs font-semibold text-[#00666b] ring-1 ring-slate-200">
                    <Icon name="clock" size={14} />
                    <select aria-label={`Jam mulai aktivitas ${i + 1}`} className="bg-transparent outline-none" value={a.jam_mulai} onChange={(e) => setA(i, { jam_mulai: e.target.value })}>{opsiJam(a.jam_mulai).map((j) => <option key={j}>{j}</option>)}</select>
                    <span className="font-normal text-slate-500">s.d.</span>
                    <select aria-label={`Jam selesai aktivitas ${i + 1}`} className="bg-transparent outline-none" value={a.jam_selesai} onChange={(e) => setA(i, { jam_selesai: e.target.value })}>{opsiJam(a.jam_selesai).map((j) => <option key={j}>{j}</option>)}</select>
                  </div>
                  <div className="space-y-1.5">
                    <Input value={a.deskripsi} onChange={(e) => setA(i, { deskripsi: e.target.value })} placeholder="Apa yang dikerjakan" aria-label={`Deskripsi aktivitas ${i + 1}`} />
                    <label className="flex items-center gap-2 text-xs text-slate-500">
                      Tugas terkait:
                      <select className="min-w-0 flex-1 rounded border border-transparent bg-transparent py-0.5 text-xs text-slate-700 outline-none hover:border-slate-200" value={a.task_id} onChange={(e) => setA(i, { task_id: e.target.value })} aria-label={`Tugas terkait aktivitas ${i + 1}`}>
                        <option value="">Tidak terkait tugas</option>
                        {tugas.data?.data.map((t) => <option key={t.id} value={t.id}>{t.judul}</option>)}
                      </select>
                    </label>
                  </div>
                  <select className={`rounded-full px-3 py-1.5 text-xs font-medium outline-none ${WARNA_STATUS[a.status_aktivitas] ?? ''}`} value={a.status_aktivitas} onChange={(e) => setA(i, { status_aktivitas: e.target.value })} aria-label={`Status aktivitas ${i + 1}`}>
                    <option value="selesai">Selesai</option><option value="dikerjakan">Dikerjakan</option><option value="belum_selesai">Belum selesai</option>
                  </select>
                  {akt.length > 1 ? <button type="button" aria-label={`Hapus aktivitas ${i + 1}`} className="rounded p-1 text-slate-400 hover:bg-white hover:text-red-600" onClick={() => setAkt(akt.filter((_, j) => j !== i))}><Icon name="trash" size={16} /></button> : <span />}
                </div>
              ))}
            </div>

            <div className="grid gap-3 border-t border-slate-100 p-5 sm:grid-cols-2">
              <Field label="Kendala"><Textarea rows={4} value={f.kendala} onChange={set('kendala')} placeholder="Tuliskan kendala selama bekerja, misalnya koneksi atau akses sistem" /></Field>
              <Field label="Rencana Besok"><Textarea rows={4} value={f.rencana_besok} onChange={set('rencana_besok')} placeholder="Tuliskan rencana pekerjaan untuk hari berikutnya" /></Field>
            </div>

            <div className="space-y-3 border-t border-slate-100 p-5">
              <div className="text-[13px] font-medium text-slate-700">Lampiran Bukti Kerja</div>
              <FileDrop accept={EXT_OK} maxBytes={MAKS} linkLabel="klik untuk upload" hint="PDF, JPG, atau PNG, maksimal 5 MB per file" onFiles={(l) => setFiles((p) => [...p, ...l])} />
              <ul className="space-y-2">
                {lama.map((x) => (
                  <li key={x.id} className="flex items-center gap-3 rounded-lg border border-slate-200 px-3 py-2.5">
                    <Icon name="fileText" size={16} className="text-brand" />
                    <div className="min-w-0 flex-1"><div className="truncate text-[13px] font-semibold text-slate-800">{x.nama_file}</div><div className="text-xs text-slate-500">{ukuran(x.ukuran)}, tersimpan</div></div>
                    <button type="button" className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-red-600" aria-label={`Hapus ${x.nama_file}`} onClick={() => hapusLama(x.id)}><Icon name="x" size={16} /></button>
                  </li>
                ))}
                {files.map((x, i) => (
                  <li key={`${x.name}${i}`} className="flex items-center gap-3 rounded-lg border border-slate-200 px-3 py-2.5">
                    <Icon name="fileText" size={16} className="text-brand" />
                    <div className="min-w-0 flex-1"><div className="truncate text-[13px] font-semibold text-slate-800">{x.name}</div><div className="text-xs text-slate-500">{ukuran(x.size)}</div></div>
                    <button type="button" className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700" aria-label={`Batalkan ${x.name}`} onClick={() => setFiles(files.filter((_, j) => j !== i))}><Icon name="x" size={16} /></button>
                  </li>
                ))}
              </ul>
            </div>

            <div className="space-y-3 border-t border-slate-100 p-5">
              <div><h3 className="text-[15px] font-semibold text-slate-800">Tanda tangan</h3><p className="text-xs text-slate-500">Diambil dari Profil dan tercantum di kolom Dibuat oleh pada dokumen. Wajib ada sebelum laporan dikirim.</p></div>
              {ttd.data?.ada ? (
                <div className="flex flex-wrap items-center gap-5">
                  <div className="flex h-24 w-56 items-center justify-center rounded-lg border border-slate-200 bg-white">{gambar ? <img src={gambar} alt="Tanda tangan kamu" className="max-h-20 max-w-[200px]" /> : <span className="text-xs text-slate-400">Memuat…</span>}</div>
                  <div className="text-[13px]">
                    <div className="font-semibold text-slate-800">{me?.name}</div>
                    {me?.jabatan && <div className="text-slate-500">{me.jabatan}</div>}
                    <Link to="/profil" className="mt-1 inline-block text-xs font-medium text-brand hover:underline">Ganti di Profil</Link>
                  </div>
                </div>
              ) : ttd.isSuccess ? (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-amber-50 px-4 py-3 ring-1 ring-amber-200">
                  <div className="flex items-start gap-2 text-[13px] text-amber-800"><Icon name="alertTriangle" size={16} className="mt-0.5" /><div><b>Kamu belum punya tanda tangan digital</b><div className="text-xs">Upload PNG di Profil dulu. Laporan tidak bisa dikirim tanpa tanda tangan.</div></div></div>
                  <Link to="/profil" className="rounded-lg border border-amber-300 bg-white px-3 py-2 text-[13px] font-medium text-amber-800 hover:bg-amber-100">Upload tanda tangan</Link>
                </div>
              ) : null}
            </div>

            <div className="flex justify-end gap-2 border-t border-slate-100 p-5">
              <Button type="button" variant="ghost" disabled={busy} onClick={() => simpan(false)}>Simpan Draft</Button>
              <Button disabled={busy || (ttd.isSuccess && !ttd.data?.ada)}>{busy ? 'Menyimpan…' : 'Kirim Laporan'}</Button>
            </div>
          </div>
        </section>

        <div className="space-y-5">
          <section className={kartu}>
            <h2 className="mb-3 text-[15px] font-semibold text-slate-800">Ringkasan {namaBulan(Number(bulanIni.slice(5, 7)) - 1)}</h2>
            <dl className={`${dalam} space-y-3 p-4 text-[13px]`}>
              {([['Hari WFH', `${ringkas.hari} hari`, ''], ['Laporan terkirim', `${ringkas.terkirim} laporan`, ''], ['Belum dilaporkan', `${ringkas.belum} hari`, ringkas.belum > 0 ? 'text-red-600' : ''], ['Rata-rata jam kerja', `${ringkas.rata.toLocaleString('id-ID', { maximumFractionDigits: 1 })} jam per hari`, '']] as const).map(([k, v, w]) => (
                <div key={k} className="flex justify-between gap-3"><dt className="text-slate-500">{k}</dt><dd className={`text-right font-semibold ${w || 'text-slate-800'}`}>{v}</dd></div>
              ))}
            </dl>
          </section>

          <section className={kartu}>
            <h2 className="mb-3 text-[15px] font-semibold text-slate-800">Alur persetujuan</h2>
            <div className={`${dalam} space-y-3.5 p-4`}>
              {[{ nama: me?.name ?? 'Kamu', sub: 'Kamu, pembuat laporan' }, ...alur.map((a) => ({ nama: a.approver_nama, sub: a.jabatan_approver ?? `Persetujuan ${a.urutan}` }))].map((o) => (
                <div key={o.nama + o.sub} className="flex items-center gap-3"><Avatar nama={o.nama} warna /><div><div className="text-[13px] font-semibold text-slate-800">{o.nama}</div><div className="text-xs text-slate-500">{o.sub}</div></div></div>
              ))}
              <p className="flex items-start gap-2 border-t border-slate-100 pt-3 text-xs text-slate-500"><Icon name="info" size={14} className="mt-0.5" /> Urutan diambil otomatis dari jabatan kamu di Marissa.</p>
            </div>
          </section>
        </div>
      </div>
    </form>
  )
}