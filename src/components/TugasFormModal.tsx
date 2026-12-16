import { useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { errorMessage, get, send } from '@/lib/api'
import { useOptions } from '@/api/options'
import { Button, ErrorBox, Field, Input, Modal, Notice, Select, Textarea, Toggle } from '@/components/ui'
import { Icon } from '@/components/icons'
import PenerimaPicker from '@/components/PenerimaPicker'
import { iso, namaDepanGabung, rentangTgl } from '@/lib/format'
import { STATUS_LABEL } from '@/lib/tugas'
import type { TugasDetail } from '@/lib/tugas'

interface Periksa {
  user_id: number
  nama: string
  tugas_aktif: number
  peringatan: { pesan: string; mengenai_deadline: boolean }[]
}

/**
 * Modal "Buat Tugas" (tanpa `tugas`) dan "Ubah Tugas" (dengan `tugas`).
 * Hak ubah tetap dicek backend: hanya pemberi tugas atau admin yang boleh mengubah isi tugas.
 */
export default function TugasFormModal({ tugas, onClose, defaultPenerima }: { tugas?: TugasDetail; onClose: () => void; /** Buka dalam mode "anggota tim" dengan penerima terpilih. */ defaultPenerima?: number[] }) {
  const edit = !!tugas
  const qc = useQueryClient()
  const proyek = useOptions('proyek')
  const users = useOptions('users')
  const [hariIni] = useState(() => iso(new Date()))

  const [untukTim, setUntukTim] = useState(edit || !!defaultPenerima?.length)
  const [f, setF] = useState({
    judul: tugas?.judul ?? '',
    deskripsi: tugas?.deskripsi ?? '',
    jenis_tugas: tugas?.jenis_tugas ?? 'development',
    prioritas: tugas?.prioritas ?? 'sedang',
    tanggal_mulai: tugas ? (tugas.tanggal_mulai ?? '') : hariIni,
    deadline: tugas?.deadline ?? hariIni,
    proyek_id: tugas?.proyek_id ? String(tugas.proyek_id) : '',
    status: tugas?.status ?? 'belum_mulai',
  })
  const [blok, setBlok] = useState(tugas?.blok_waktu ?? true)
  const [pilih, setPilih] = useState<number[]>(tugas ? tugas.penerima.map((p) => p.id) : (defaultPenerima ?? []))
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)

  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const v = e.target.value
    setF((p) => {
      const n = { ...p, [k]: v }
      // jaga urutan tanggal: deadline tidak boleh sebelum mulai
      if (k === 'tanggal_mulai' && n.deadline && v > n.deadline) n.deadline = v
      return n
    })
  }

  const tanggalOk = !!f.deadline && (!f.tanggal_mulai || f.tanggal_mulai <= f.deadline)
  const periksa = useQuery({
    queryKey: ['tugas-periksa', pilih.join(','), f.tanggal_mulai, f.deadline],
    queryFn: () => get<Periksa[]>('/api/tugas/periksa', { user_ids: pilih.join(','), tanggal_mulai: f.tanggal_mulai, deadline: f.deadline }),
    enabled: untukTim && pilih.length > 0 && tanggalOk,
    staleTime: 30_000,
  })
  const aktif = useMemo(() => Object.fromEntries((periksa.data ?? []).map((p) => [p.user_id, p.tugas_aktif])), [periksa.data])
  const peringatan = (periksa.data ?? []).flatMap((p) => p.peringatan)

  const namaTerpilih = pilih.map((id) => users.data?.find((u) => u.id === id)?.name).filter((n): n is string => !!n)
  const siapa = untukTim ? namaDepanGabung(namaTerpilih) || 'anggota terpilih' : 'kamu'
  const rentang = tanggalOk && f.tanggal_mulai ? rentangTgl(f.tanggal_mulai, f.deadline) : ''

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (untukTim && pilih.length === 0) return setErr('Pilih minimal satu anggota tim')
    if (!tanggalOk) return setErr('Tanggal mulai tidak boleh setelah deadline')
    if (blok && !f.tanggal_mulai) return setErr('Blok waktu memerlukan tanggal mulai')
    setErr('')
    setBusy(true)
    try {
      const body = {
        judul: f.judul.trim(),
        deskripsi: f.deskripsi.trim() || null,
        jenis_tugas: f.jenis_tugas,
        prioritas: f.prioritas,
        tanggal_mulai: f.tanggal_mulai || null,
        deadline: f.deadline,
        proyek_id: f.proyek_id ? Number(f.proyek_id) : null,
        blok_waktu: blok,
      }
      if (tugas) {
        await send('put', `/api/tugas/${tugas.id}`, { ...body, event_id: tugas.event_id, ditugaskan_ke: pilih })
        if (f.status !== tugas.status) await send('put', `/api/tugas/${tugas.id}/status`, { status: f.status })
      } else {
        await send('post', '/api/tugas', { ...body, ditugaskan_ke: untukTim ? pilih : [] })
      }
      await Promise.all(
        ['tugas', 'tugas-detail', 'tugas-selesai', 'tim-anggota'].map((k) => qc.invalidateQueries({ queryKey: [k] })),
      )
      onClose()
    } catch (e) {
      setErr(errorMessage(e))
      setBusy(false)
    }
  }

  const seg = (aktifTab: boolean) =>
    `flex items-center justify-center gap-2 rounded-lg border px-3 py-2.5 text-sm font-medium transition ${
      aktifTab ? 'border-brand bg-white text-brand' : 'border-transparent text-slate-600 hover:text-slate-800'
    }`

  return (
    <Modal
      title={edit ? 'Ubah Tugas' : 'Buat Tugas'}
      subtitle={edit ? 'Perbarui isi tugas, penerima, atau jadwalnya' : 'Catat tugas sendiri atau berikan tugas ke anggota tim'}
      onClose={onClose}
      footer={
        <>
          <Button type="button" variant="ghost" onClick={onClose}>Batal</Button>
          <Button type="submit" form="form-tugas" disabled={busy}>
            {busy ? 'Menyimpan…' : edit ? 'Simpan perubahan' : 'Buat tugas'}
          </Button>
        </>
      }
    >
      <form id="form-tugas" onSubmit={submit} className="space-y-4">
        {err && <ErrorBox msg={err} />}

        {!edit && (
          <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1">
            <button type="button" className={seg(!untukTim)} onClick={() => setUntukTim(false)}>
              <Icon name="user" size={16} /> Untuk saya sendiri
            </button>
            <button type="button" className={seg(untukTim)} onClick={() => setUntukTim(true)}>
              <Icon name="users" size={16} /> Untuk anggota tim
            </button>
          </div>
        )}

        <Field label="Judul tugas">
          <Input value={f.judul} onChange={set('judul')} required maxLength={255} placeholder="mis. Integrasi API login Marissa" />
        </Field>

        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Jenis tugas">
            <Select value={f.jenis_tugas} onChange={set('jenis_tugas')}>
              <option value="development">Development</option>
              <option value="bug_fixing">Bug Fixing</option>
              <option value="lainnya">Lainnya</option>
            </Select>
          </Field>
          <Field label="Prioritas">
            <Select value={f.prioritas} onChange={set('prioritas')}>
              <option value="rendah">Rendah</option>
              <option value="sedang">Sedang</option>
              <option value="tinggi">Tinggi</option>
            </Select>
          </Field>
        </div>

        <Field label="Deskripsi">
          <Textarea rows={4} value={f.deskripsi} onChange={set('deskripsi')} placeholder="Jelaskan apa yang perlu dikerjakan" />
        </Field>

        {untukTim && (
          <div className="space-y-2">
            <Field label="Ditugaskan ke">
              <PenerimaPicker users={(users.data ?? []).map((u) => ({ id: u.id, name: String(u.name) }))} value={pilih} onChange={setPilih} aktif={aktif} />
            </Field>
            {peringatan.length > 0 && (
              <Notice tone="warning" icon="alertTriangle">
                {peringatan.map((p, i) => (
                  <div key={i}>{p.pesan}</div>
                ))}
              </Notice>
            )}
          </div>
        )}

        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Mulai">
            <Input type="date" value={f.tanggal_mulai} onChange={set('tanggal_mulai')} required={!edit} />
          </Field>
          <Field label="Deadline">
            <Input type="date" value={f.deadline} min={f.tanggal_mulai || undefined} onChange={set('deadline')} required />
          </Field>
        </div>

        <div className={`grid gap-3 ${edit ? 'sm:grid-cols-2' : ''}`}>
          <Field label="Terkait proyek">
            <Select value={f.proyek_id} onChange={set('proyek_id')}>
              <option value="">Tanpa proyek</option>
              {proyek.data?.map((p) => <option key={p.id} value={p.id}>{String(p.nama_proyek)}</option>)}
            </Select>
          </Field>
          {edit && (
            <Field label="Status">
              <Select value={f.status} onChange={set('status')}>
                {['belum_mulai', 'dikerjakan', 'selesai'].map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
              </Select>
            </Field>
          )}
        </div>
        {edit && tugas?.event_judul && (
          <p className="-mt-2 text-xs text-slate-500">Tugas ini juga terkait event “{tugas.event_judul}” (tetap dipertahankan).</p>
        )}

        <div className="flex items-center gap-3 rounded-xl border border-slate-200 px-4 py-3">
          <Toggle checked={blok} onChange={setBlok} label="Blok waktu di Penjadwalan" />
          <div className="min-w-0">
            <div className="text-sm font-medium text-slate-800">Blok waktu di Penjadwalan</div>
            <div className="text-xs text-slate-500">
              Tugas tampil sebagai blok di jadwal {siapa}
              {rentang ? `, ${rentang}` : ''}
            </div>
          </div>
        </div>

        {untukTim && namaTerpilih.length > 0 && (
          <Notice tone="info">
            Tugas masuk ke Tugas Saya milik {siapa}. Beban kerja mereka di Manajemen Tim ikut bertambah.
          </Notice>
        )}
      </form>
    </Modal>
  )
}