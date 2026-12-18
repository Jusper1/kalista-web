import { useMemo, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useMutation, useQueries, useQuery, useQueryClient } from '@tanstack/react-query'
import { download, errorMessage, get, send, upload } from '@/lib/api'
import { useOptions } from '@/api/options'
import { Avatar, Button, ErrorBox, Field, HeaderIconButton, Input, Notice, PageHeader, Select, Spinner, Textarea } from '@/components/ui'
import { Icon } from '@/components/icons'
import FileDrop from '@/components/FileDrop'
import PenerimaPicker from '@/components/PenerimaPicker'
import SphSections from '@/components/SphSections'
import { iso, tglPanjang } from '@/lib/format'
import { PERAN_BAWAAN, hariAntara, ukuranFile } from '@/lib/project'
import type { ProyekDetail } from '@/lib/project'
import { hitungTimeline, sphAdaIsi, sphDari } from '@/lib/sph'
import type { SphData } from '@/lib/sph'

interface PhaseDraft {
  id?: number
  nama: string
  mulai: string
  selesai: string
  status: string
  anggota: Record<string, number[]> // peran -> user_id[]
  extra: string[] // peran kustom yang ditambahkan di phase ini
}
const kosong = (): PhaseDraft => ({ nama: '', mulai: '', selesai: '', status: 'belum_mulai', anggota: {}, extra: [] })

interface Periksa {
  peringatan: { pesan: string }[]
}

/** Wrapper: bila ada :id, muat dulu detail project untuk mode Edit. */
export default function ProjectForm() {
  const { id } = useParams()
  const q = useQuery({ queryKey: ['project', id], queryFn: () => get<ProyekDetail>(`/api/projects/${id}`), enabled: !!id })
  // Data SPH bersifat tambahan: bila endpoint belum tersedia, form tetap bisa dipakai dengan SPH kosong.
  const sphQ = useQuery({ queryKey: ['project-sph', id], queryFn: () => get<Partial<SphData>>(`/api/projects/${id}/sph`), enabled: !!id, retry: false })
  if (id && (q.isLoading || sphQ.isLoading)) return <Spinner />
  if (id && (q.isError || !q.data)) return <ErrorBox msg={errorMessage(q.error)} />
  return <Form key={id ?? 'baru'} d={q.data} sph0={sphQ.data} />
}

function Form({ d, sph0 }: { d?: ProyekDetail; sph0?: Partial<SphData> }) {
  const edit = !!d
  const nav = useNavigate()
  const qc = useQueryClient()
  const users = useOptions('users')
  const nama = (id: number) => String(users.data?.find((u) => u.id === id)?.name ?? `#${id}`)

  const [f, setF] = useState(() => ({
    nama_proyek: d?.nama_proyek ?? '',
    klien_unit: d?.klien_unit ?? '',
    pic_id: d?.pic_id ? String(d.pic_id) : '',
    deskripsi: d?.deskripsi ?? '',
  }))
  const [phases, setPhases] = useState<PhaseDraft[]>(() =>
    d?.phases?.length
      ? d.phases.map((p) => {
          const anggota: Record<string, number[]> = {}
          for (const a of p.anggota ?? []) anggota[a.peran] = [...(anggota[a.peran] ?? []), a.user_id]
          return {
            id: p.id, nama: p.nama_phase, mulai: p.tanggal_mulai?.slice(0, 10) ?? '', selesai: p.tanggal_selesai?.slice(0, 10) ?? '',
            status: p.status, anggota, extra: Object.keys(anggota).filter((r) => !PERAN_BAWAAN.includes(r)),
          }
        })
      : [kosong()],
  )
  const [sph, setSph] = useState<SphData>(() => sphDari(sph0))
  const [files, setFiles] = useState<File[]>([])
  const [materi, setMateri] = useState(d?.materials ?? [])
  const [peranBaru, setPeranBaru] = useState<{ i: number; text: string } | null>(null)
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const [createdId, setCreatedId] = useState<number | null>(null)
  // Langkah yang sudah sukses, supaya percobaan ulang tidak menggandakan phase/materi atau menghapus dua kali.
  const done = useRef(new Set<string>())

  const setPhase = (i: number, patch: Partial<PhaseDraft>) => setPhases((p) => p.map((x, j) => (j === i ? { ...x, ...patch } : x)))
  const setPeran = (i: number, peran: string, ids: number[]) => setPhase(i, { anggota: { ...phases[i]!.anggota, [peran]: ids } })
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setF((p) => ({ ...p, [k]: e.target.value }))

  const idAnggota = useMemo(() => [...new Set(phases.flatMap((p) => Object.values(p.anggota).flat()))], [phases])

  // Beban tugas aktif semua anggota (chip "N aktif" dan panel samping).
  const bebanQ = useQuery({ queryKey: ['tim-beban'], queryFn: () => get<{ user_id: number; aktif: number }[]>('/api/tim/beban'), retry: false })
  const aktif = useMemo(() => Object.fromEntries((bebanQ.data ?? []).map((b) => [b.user_id, b.aktif])), [bebanQ.data])

  // Peringatan cuti/dinas yang bentrok dengan tanggal tiap phase.
  const cek = useQueries({
    queries: phases.map((p) => {
      const ids = [...new Set(Object.values(p.anggota).flat())]
      return {
        queryKey: ['periksa-phase', ids.join(','), p.mulai, p.selesai],
        queryFn: () => get<Periksa[]>('/api/tugas/periksa', { user_ids: ids.join(','), tanggal_mulai: p.mulai, deadline: p.selesai }),
        enabled: ids.length > 0 && !!p.mulai && !!p.selesai && p.mulai <= p.selesai,
        retry: false,
        staleTime: 30_000,
      }
    }),
  })
  const peringatan = cek.flatMap((c, i) => (c.data ?? []).flatMap((x) => x.peringatan.map((w) => `Phase ${i + 1}: ${w.pesan}`)))

  const tglMulai = phases.map((p) => p.mulai).filter(Boolean).sort()[0]
  const tglSelesai = phases.map((p) => p.selesai).filter(Boolean).sort().slice(-1)[0]
  const durasi = tglMulai && tglSelesai ? hariAntara(tglMulai, tglSelesai) + 1 : null
  const mandays = useMemo(() => hitungTimeline(sph.timeline).total, [sph.timeline])

  const hapusMateri = useMutation({
    mutationFn: (mid: number) => send('delete', `/api/projects/${d!.id}/materials/${mid}`),
    onSuccess: (_, mid) => {
      setMateri((m) => m.filter((x) => x.id !== mid))
      qc.invalidateQueries({ queryKey: ['project'] })
    },
    onError: (e) => setErr(errorMessage(e)),
  })

  const simpan = async (status: string) => {
    setErr('')
    if (!f.nama_proyek.trim()) return setErr('Nama project wajib diisi')
    for (const [i, p] of phases.entries()) {
      if (!p.nama.trim()) return setErr(`Nama phase ${i + 1} wajib diisi (atau hapus phase yang tidak dipakai)`)
      if (p.mulai && p.selesai && p.mulai > p.selesai) return setErr(`Phase ${i + 1}: tanggal mulai tidak boleh setelah tanggal selesai`)
    }
    setBusy(true)
    const ok = async (key: string, fn: () => Promise<unknown>) => {
      if (done.current.has(key)) return
      await fn()
      done.current.add(key)
    }
    try {
      const info = {
        nama_proyek: f.nama_proyek.trim(),
        klien_unit: f.klien_unit.trim() || null,
        deskripsi: f.deskripsi.trim() || null,
        pic_id: f.pic_id ? Number(f.pic_id) : null,
        tanggal_mulai: tglMulai ?? d?.tanggal_mulai?.slice(0, 10) ?? null,
        tanggal_selesai: tglSelesai ?? d?.tanggal_selesai?.slice(0, 10) ?? null,
        status: edit ? d!.status : status,
      }
      let id = d?.id ?? createdId
      if (edit) await ok('info', () => send('put', `/api/projects/${d!.id}`, info))
      else if (!id) {
        const p = await send<{ id: number }>('post', '/api/proyek', info)
        id = p.id
        setCreatedId(id)
      }
      const body = (p: PhaseDraft, i: number) => ({
        urutan: i + 1,
        nama_phase: p.nama.trim(),
        tanggal_mulai: p.mulai || null,
        tanggal_selesai: p.selesai || null,
        status: p.status,
        anggota: Object.entries(p.anggota).flatMap(([peran, ids]) => ids.map((user_id) => ({ user_id, peran }))),
      })
      if (edit) {
        // Urutan: hapus dulu, lalu ubah (menurun nomor urutan), terakhir tambah — menghindari bentrok kunci unik urutan.
        const tetap = new Set(phases.map((p) => p.id).filter(Boolean))
        for (const old of d!.phases ?? []) {
          if (!tetap.has(old.id)) await ok(`del${old.id}`, () => send('delete', `/api/projects/${id}/phases/${old.id}`))
        }
      }
      for (const [i, p] of phases.entries()) {
        if (p.id) await ok(`upd${p.id}`, () => send('put', `/api/projects/${id}/phases/${p.id}`, body(p, i)))
        else await ok(`new${i}`, () => send('post', `/api/projects/${id}/phases`, body(p, i)))
      }
      for (const [i, file] of files.entries()) await ok(`file${i}`, () => upload(`/api/projects/${id}/materials`, 'file', file))
      if (edit || sphAdaIsi(sph)) await ok('sph', () => send('put', `/api/projects/${id}/sph`, { ...sph, tanggal_surat: sph.tanggal_surat || iso(new Date()) }))
      ;['project-list', 'project', 'project-sph'].forEach((k) => qc.invalidateQueries({ queryKey: [k] }))
      nav(`/project/${id}`)
    } catch (e) {
      setErr(errorMessage(e))
      setBusy(false)
    }
  }
  const submit = (e: FormEvent) => {
    e.preventDefault()
    simpan('persiapan')
  }

  const rowsPeran = (p: PhaseDraft) => [...PERAN_BAWAAN, ...p.extra.filter((r) => !PERAN_BAWAAN.includes(r))]
  const pilihan = (users.data ?? []).map((u) => ({ id: u.id, name: String(u.name) }))
  const kartu = 'rounded-2xl bg-slate-100/70 p-5'
  const dalam = 'rounded-xl bg-white shadow-sm ring-1 ring-slate-200/70'

  return (
    <form onSubmit={submit}>
      <PageHeader
        title={edit ? 'Edit Project' : 'Buat Project'}
        subtitle={<>{edit ? 'Perbarui detail, phase, dan anggota' : 'Isi detail, bagi phase, lalu assign anggota'} <span className="mx-1.5 opacity-60">•</span> {tglPanjang()}</>}
        actions={
          <>
            <HeaderIconButton icon="arrowLeft" label="Kembali" type="button" onClick={() => nav(edit ? `/project/${d!.id}` : '/project')} />
          </>
        }
      />
      {err && (
        <div className="mb-4">
          <ErrorBox msg={createdId ? `${err}. Project sudah dibuat; kirim lagi untuk melanjutkan sisanya.` : err} />
          {createdId && <button type="button" className="mt-2 text-[13px] font-medium text-brand hover:underline" onClick={() => nav(`/project/${createdId}`)}>Buka detail project</button>}
        </div>
      )}

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_300px]">
        <section className={kartu}>
          <h2 className="mb-3 text-[15px] font-semibold text-slate-800">Form project</h2>
          <div className={dalam}>
            <div className="space-y-4 p-5">
              <div>
                <h3 className="text-[15px] font-semibold text-slate-800">Informasi project</h3>
                <p className="text-xs text-slate-500">Data dasar yang tampil di daftar project</p>
              </div>
              <Field label="Nama project"><Input value={f.nama_proyek} onChange={set('nama_proyek')} required maxLength={255} disabled={!!createdId} placeholder="mis. CR dan Penambahan Modul Marissa" /></Field>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Klien atau unit"><Input value={f.klien_unit} onChange={set('klien_unit')} disabled={!!createdId} placeholder="mis. Kisel Group, HC Business Partner" /></Field>
                <Field label="Project manager">
                  <Select value={f.pic_id} onChange={set('pic_id')} disabled={!!createdId}>
                    <option value="">Pilih project manager</option>
                    {users.data?.map((u) => <option key={u.id} value={u.id}>{String(u.name)}</option>)}
                  </Select>
                </Field>
              </div>
              <Field label="Deskripsi"><Textarea rows={4} value={f.deskripsi} onChange={set('deskripsi')} disabled={!!createdId} placeholder="Ringkasan tujuan dan ruang lingkup project" /></Field>
            </div>

            <div className="space-y-3 border-t border-slate-100 p-5">
              <div>
                <h3 className="text-[15px] font-semibold text-slate-800">Materi project</h3>
                <p className="text-xs text-slate-500">Upload PPT kickoff atau proposal supaya tim punya acuan yang sama</p>
              </div>
              <div className="text-[13px] font-medium text-slate-700">File presentasi</div>
              <FileDrop onFiles={(l) => setFiles((p) => [...p, ...l])} hint="PPTX, PDF, DOCX, XLSX, atau gambar, maksimal 10 MB" />
              <ul className="space-y-2">
                {materi.map((m) => (
                  <li key={m.id} className="flex items-center gap-3 rounded-lg border border-slate-200 px-3 py-2.5">
                    <span className="inline-flex h-8 w-8 items-center justify-center rounded-md bg-[#d6efec] text-brand"><Icon name="fileText" size={16} /></span>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[13px] font-semibold text-slate-800">{m.nama_file}</div>
                      <div className="text-xs text-slate-500">{ukuranFile(m.ukuran)}{m.nama_pengunggah ? `, diunggah ${m.nama_pengunggah}` : ''}</div>
                    </div>
                    <button type="button" className="rounded p-1.5 text-slate-400 hover:bg-slate-100 hover:text-brand" aria-label="Unduh" onClick={() => download(`/api/projects/${d!.id}/materials/${m.id}/download`, m.nama_file).catch((e) => setErr(errorMessage(e)))}><Icon name="download" size={16} /></button>
                    <button type="button" className="rounded p-1.5 text-slate-400 hover:bg-slate-100 hover:text-red-600" aria-label="Hapus materi" disabled={hapusMateri.isPending} onClick={() => confirm(`Hapus ${m.nama_file}?`) && hapusMateri.mutate(m.id)}><Icon name="trash" size={16} /></button>
                  </li>
                ))}
                {files.map((x, i) => (
                  <li key={`${x.name}${i}`} className="flex items-center gap-3 rounded-lg border border-slate-200 px-3 py-2.5">
                    <span className="inline-flex h-8 w-8 items-center justify-center rounded-md bg-[#d6efec] text-brand"><Icon name="fileText" size={16} /></span>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[13px] font-semibold text-slate-800">{x.name}</div>
                      <div className="text-xs text-slate-500">{ukuranFile(x.size)}, siap diunggah</div>
                    </div>
                    <button type="button" className="rounded p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700" aria-label="Batalkan file" onClick={() => setFiles(files.filter((_, j) => j !== i))}><Icon name="x" size={16} /></button>
                  </li>
                ))}
              </ul>
            </div>

            <div className="space-y-4 border-t border-slate-100 p-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="text-[15px] font-semibold text-slate-800">Phase dan tim</h3>
                  <p className="text-xs text-slate-500">Bagi project per phase, lalu tentukan siapa yang pegang tiap peran</p>
                </div>
                <button type="button" onClick={() => setPhases([...phases, kosong()])} className="inline-flex items-center gap-1 text-[13px] font-medium text-brand hover:underline">
                  <Icon name="plus" size={14} /> Tambah phase
                </button>
              </div>

              {phases.map((p, i) => (
                <div key={p.id ?? `n${i}`} className="space-y-3 rounded-xl border border-slate-200 p-4">
                  <div className="flex items-center justify-between">
                    <b className="text-[13px] text-slate-800">Phase {i + 1}</b>
                    {phases.length > 1 && (
                      <button type="button" aria-label={`Hapus phase ${i + 1}`} className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-red-600" onClick={() => confirm(`Hapus phase ${i + 1}?`) && setPhases(phases.filter((_, j) => j !== i))}>
                        <Icon name="trash" size={16} />
                      </button>
                    )}
                  </div>
                  <div className="grid gap-3 sm:grid-cols-[1fr_150px_150px]">
                    <Field label="Nama phase"><Input value={p.nama} onChange={(e) => setPhase(i, { nama: e.target.value })} placeholder="mis. Discovery dan desain" /></Field>
                    <Field label="Mulai"><Input type="date" value={p.mulai} onChange={(e) => setPhase(i, { mulai: e.target.value, selesai: p.selesai && e.target.value > p.selesai ? e.target.value : p.selesai })} /></Field>
                    <Field label="Selesai"><Input type="date" value={p.selesai} min={p.mulai || undefined} onChange={(e) => setPhase(i, { selesai: e.target.value })} /></Field>
                  </div>
                  <div>
                    <div className="mb-2 text-[13px] font-medium text-slate-700">Tim per peran</div>
                    <div className="space-y-2">
                      {rowsPeran(p).map((peran) => (
                        <div key={peran} className="grid items-center gap-3 sm:grid-cols-[80px_1fr]">
                          <span className="text-xs text-slate-500">{peran}</span>
                          <PenerimaPicker users={pilihan} value={p.anggota[peran] ?? []} onChange={(ids) => setPeran(i, peran, ids)} aktif={aktif} placeholder="Tambah…" emptyPlaceholder="Pilih anggota…" />
                        </div>
                      ))}
                    </div>
                    {peranBaru?.i === i ? (
                      <div className="mt-2 flex items-center gap-2 sm:ml-[92px]">
                        <Input
                          autoFocus
                          className="!w-48 !py-1.5"
                          placeholder="Nama peran, mis. DevOps"
                          maxLength={50}
                          value={peranBaru.text}
                          onChange={(e) => setPeranBaru({ i, text: e.target.value })}
                          onKeyDown={(e) => {
                            if (e.key === 'Escape') setPeranBaru(null)
                            if (e.key === 'Enter') {
                              e.preventDefault()
                              const t = peranBaru.text.trim()
                              if (t && !rowsPeran(p).includes(t)) setPhase(i, { extra: [...p.extra, t] })
                              setPeranBaru(null)
                            }
                          }}
                        />
                        <span className="text-xs text-slate-500">Enter untuk menambah</span>
                      </div>
                    ) : (
                      <button type="button" onClick={() => setPeranBaru({ i, text: '' })} className="mt-2 inline-flex items-center gap-1 text-[13px] font-medium text-brand hover:underline">
                        <Icon name="plus" size={13} /> Tambah peran
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>

            <SphSections value={sph} onChange={setSph} />

            {peringatan.length > 0 && (
              <div className="space-y-3 border-t border-slate-100 p-5">
                <div>
                  <h3 className="text-[15px] font-semibold text-slate-800">Jadwal anggota</h3>
                  <p className="text-xs text-slate-500">Cek bentrok cuti atau dinas dengan tanggal phase</p>
                </div>
                <Notice tone="warning" icon="alertTriangle">
                  {peringatan.map((w, i) => <div key={i}>{w}</div>)}
                  <div className="mt-0.5 text-xs opacity-80">Cek lagi sebelum project dibuat.</div>
                </Notice>
              </div>
            )}

            <div className="flex flex-wrap justify-end gap-2 border-t border-slate-100 p-5">
              <Button type="button" variant="ghost" onClick={() => nav(edit ? `/project/${d!.id}` : '/project')}>Batal</Button>
              {!edit && <Button type="button" variant="ghost" disabled={busy} onClick={() => simpan('draft')}>Simpan sebagai draft</Button>}
              <Button disabled={busy}>{busy ? 'Menyimpan…' : edit ? 'Simpan perubahan' : createdId ? 'Lanjutkan simpan' : 'Simpan project'}</Button>
            </div>
          </div>
        </section>

        <div className="space-y-5">
          <section className={kartu}>
            <h2 className="mb-3 text-[15px] font-semibold text-slate-800">Ringkasan</h2>
            <dl className={`${dalam} space-y-3 p-4 text-[13px]`}>
              {[
                ['Durasi', mandays > 0 ? `${mandays} ${sph.timeline.mode === 'mandays' ? 'mandays' : 'hari'}` : durasi ? `${durasi} hari` : '—'],
                ['Phase', `${phases.filter((p) => p.nama.trim()).length} phase`],
                ['Anggota', `${idAnggota.length} orang`],
                ['Materi', `${materi.length + files.length} file`],
              ].map(([k, v]) => (
                <div key={k} className="flex justify-between"><dt className="text-slate-500">{k}</dt><dd className="font-semibold text-slate-800">{v}</dd></div>
              ))}
            </dl>
          </section>

          <section className={kartu}>
            <h2 className="mb-3 text-[15px] font-semibold text-slate-800">Beban anggota minggu ini</h2>
            <div className={`${dalam} p-4`}>
              {idAnggota.length === 0 ? (
                <p className="py-3 text-center text-[13px] text-slate-500">Pilih anggota di phase untuk melihat beban kerjanya.</p>
              ) : (
                <ul className="space-y-3">
                  {idAnggota.map((uid) => {
                    const n = aktif[uid] ?? 0
                    const gaya = n >= 5 ? 'bg-red-100 text-red-700' : n >= 3 ? 'bg-amber-100 text-amber-700' : 'bg-[#d6efec] text-[#00666b]'
                    const titik = n >= 5 ? 'bg-red-500' : n >= 3 ? 'bg-amber-500' : 'bg-brand'
                    return (
                      <li key={uid} className="flex items-center gap-2.5 text-[13px]">
                        <Avatar nama={nama(uid)} size="sm" warna />
                        <span className="flex-1 truncate font-medium text-slate-800">{nama(uid)}</span>
                        <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ${gaya}`}><i className={`h-1.5 w-1.5 rounded-full ${titik}`} />{n} tugas</span>
                      </li>
                    )
                  })}
                </ul>
              )}
              <p className="mt-3 border-t border-slate-100 pt-3 text-xs text-slate-500">Dihitung dari tugas aktif di Tugas Saya. Merah berarti sudah penuh, sebaiknya jangan ditambah.</p>
            </div>
          </section>

          <section className={kartu}>
            <h2 className="mb-3 text-[15px] font-semibold text-slate-800">Alur project</h2>
            <ol className={`${dalam} space-y-3 p-4`}>
              {[
                ['Draft dan SPH', 'Simpan form, SPH dibuat otomatis'],
                ['Tanda tangan SPH', 'Unduh, minta tanda tangan, lalu upload'],
                ['Eksekusi', 'Project berjalan dan phase siap dikerjakan'],
              ].map(([t, s], i) => (
                <li key={t} className="flex items-start gap-3">
                  <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#d6efec] text-[11px] font-semibold text-brand">{i + 1}</span>
                  <div><div className="text-[13px] font-semibold text-slate-800">{t}</div><div className="text-xs text-slate-500">{s}</div></div>
                </li>
              ))}
            </ol>
          </section>
        </div>
      </div>
    </form>
  )
}