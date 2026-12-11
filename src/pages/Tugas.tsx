import { useState } from 'react'
import type { FormEvent } from 'react'
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { errorMessage, get, getList, send } from '@/lib/api'
import { useAuth } from '@/auth/AuthContext'
import { useOptions } from '@/api/options'
import {
  Badge, Button, Card, Empty, ErrorBox, Field, Input, Modal, PageHeader, Pagination, Select, Spinner, Stat, Textarea,
} from '@/components/ui'
import { iso, label, tgl } from '@/lib/format'

interface Tugas {
  id: number
  judul: string
  jenis_tugas: string
  prioritas: string
  proyek_nama: string | null
  diberikan_oleh_nama: string
  diberikan_oleh_saya: boolean
  deadline: string
  tanggal_selesai: string | null
  status: string
  terlambat: boolean
  ketepatan: { label: string; hari: number } | null
  penerima: { id: number; name: string }[]
}

const STATUS = ['belum_mulai', 'dikerjakan', 'selesai']

function TugasForm({ onClose }: { onClose: () => void }) {
  const qc = useQueryClient()
  const proyek = useOptions('proyek')
  const users = useOptions('users')
  const [untukTim, setUntukTim] = useState(false)
  const [f, setF] = useState({
    judul: '', deskripsi: '', jenis_tugas: 'lainnya', prioritas: 'sedang',
    deadline: iso(new Date()), proyek_id: '',
  })
  const [pilih, setPilih] = useState<number[]>([])
  const [err, setErr] = useState('')
  const m = useMutation({
    mutationFn: () =>
      send('post', '/api/tugas', {
        judul: f.judul,
        deskripsi: f.deskripsi || null,
        jenis_tugas: f.jenis_tugas,
        prioritas: f.prioritas,
        deadline: f.deadline,
        proyek_id: f.proyek_id ? Number(f.proyek_id) : null,
        ditugaskan_ke: untukTim ? pilih : [],
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['tugas'] })
      onClose()
    },
    onError: (e) => setErr(errorMessage(e)),
  })
  const submit = (e: FormEvent) => {
    e.preventDefault()
    setErr('')
    m.mutate()
  }
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
    setF({ ...f, [k]: e.target.value })

  return (
    <Modal title="Buat Tugas" onClose={onClose}>
      <form onSubmit={submit} className="space-y-3">
        {err && <ErrorBox msg={err} />}
        <div className="flex gap-2">
          <Button type="button" variant={untukTim ? 'ghost' : 'primary'} onClick={() => setUntukTim(false)}>Untuk saya</Button>
          <Button type="button" variant={untukTim ? 'primary' : 'ghost'} onClick={() => setUntukTim(true)}>Untuk anggota tim</Button>
        </div>
        <Field label="Judul tugas"><Input value={f.judul} onChange={set('judul')} required maxLength={255} /></Field>
        <Field label="Deskripsi"><Textarea rows={3} value={f.deskripsi} onChange={set('deskripsi')} /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Jenis">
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
          <Field label="Deadline"><Input type="date" value={f.deadline} onChange={set('deadline')} required /></Field>
          <Field label="Proyek">
            <Select value={f.proyek_id} onChange={set('proyek_id')}>
              <option value="">— Tanpa proyek —</option>
              {proyek.data?.map((p) => <option key={p.id} value={p.id}>{String(p.nama_proyek)}</option>)}
            </Select>
          </Field>
        </div>
        {untukTim && (
          <Field label="Ditugaskan ke" hint="Bisa pilih lebih dari satu (Ctrl/Cmd + klik)">
            <select
              multiple
              size={6}
              className="w-full rounded-lg border border-slate-300 p-2 text-sm"
              value={pilih.map(String)}
              onChange={(e) => setPilih(Array.from(e.target.selectedOptions, (o) => Number(o.value)))}
            >
              {users.data?.map((u) => <option key={u.id} value={u.id}>{String(u.name)}</option>)}
            </select>
          </Field>
        )}
        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="ghost" onClick={onClose}>Batal</Button>
          <Button disabled={m.isPending}>{m.isPending ? 'Menyimpan…' : 'Simpan'}</Button>
        </div>
      </form>
    </Modal>
  )
}

export default function TugasSaya() {
  const { can } = useAuth()
  const qc = useQueryClient()
  const [page, setPage] = useState(1)
  const [peran, setPeran] = useState<'penerima' | 'pemberi'>('penerima')
  const [q, setQ] = useState('')
  const [status, setStatus] = useState('')
  const [prioritas, setPrioritas] = useState('')
  const [urut, setUrut] = useState('deadline_asc')
  const [open, setOpen] = useState(false)

  const ringkas = useQuery({
    queryKey: ['tugas', 'ringkasan'],
    queryFn: () => get<{ aktif: number; sedang_dikerjakan: number; jatuh_tempo_minggu_ini: number; terlambat: number }>('/api/tugas/ringkasan'),
  })
  const list = useQuery({
    queryKey: ['tugas', 'list', { page, peran, q, status, prioritas, urut }],
    queryFn: () => getList<Tugas>('/api/tugas', { page, peran, q, status, prioritas, urut }),
    placeholderData: keepPreviousData,
  })
  const ubah = useMutation({
    mutationFn: ({ id, status }: { id: number; status: string }) => send('put', `/api/tugas/${id}/status`, { status }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['tugas'] }),
    onError: (e) => alert(errorMessage(e)),
  })
  const hapus = useMutation({
    mutationFn: (id: number) => send('delete', `/api/tugas/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['tugas'] }),
    onError: (e) => alert(errorMessage(e)),
  })
  const reset = () => setPage(1)

  return (
    <div className="space-y-4">
      <PageHeader
        title="Tugas Saya"
        actions={can('tugas_saya', 'buat') && <Button variant="ghost" className="!text-brand" onClick={() => setOpen(true)}>+ Buat Tugas</Button>}
      />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Tugas Aktif" value={ringkas.data?.aktif ?? '–'} />
        <Stat label="Sedang Dikerjakan" value={ringkas.data?.sedang_dikerjakan ?? '–'} />
        <Stat label="Jatuh Tempo Minggu Ini" value={ringkas.data?.jatuh_tempo_minggu_ini ?? '–'} />
        <Stat label="Terlambat" value={ringkas.data?.terlambat ?? '–'} tone="danger" />
      </div>
      <Card>
        <div className="mb-3 flex flex-wrap gap-2">
          <Select className="!w-auto" value={peran} onChange={(e) => { setPeran(e.target.value as typeof peran); reset() }}>
            <option value="penerima">Untuk saya</option>
            <option value="pemberi">Diberikan oleh saya</option>
          </Select>
          <Input className="!w-56" placeholder="Cari judul tugas…" value={q} onChange={(e) => { setQ(e.target.value); reset() }} />
          <Select className="!w-auto" value={status} onChange={(e) => { setStatus(e.target.value); reset() }}>
            <option value="">Semua status</option>
            <option value="belum_mulai">Belum mulai</option>
            <option value="dikerjakan">Dikerjakan</option>
            <option value="terlambat">Terlambat</option>
          </Select>
          <Select className="!w-auto" value={prioritas} onChange={(e) => { setPrioritas(e.target.value); reset() }}>
            <option value="">Semua prioritas</option>
            <option value="tinggi">Tinggi</option>
            <option value="sedang">Sedang</option>
            <option value="rendah">Rendah</option>
          </Select>
          <Select className="!w-auto" value={urut} onChange={(e) => { setUrut(e.target.value); reset() }}>
            <option value="deadline_asc">Deadline terdekat</option>
            <option value="deadline_desc">Deadline terjauh</option>
            <option value="prioritas">Prioritas</option>
            <option value="terbaru">Terbaru</option>
          </Select>
        </div>
        {list.isLoading && <Spinner />}
        {list.isError && <ErrorBox msg={errorMessage(list.error)} />}
        {list.data && list.data.data.length === 0 && <Empty>Tidak ada tugas.</Empty>}
        {list.data && list.data.data.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-slate-500">
                <tr>
                  <th className="px-3 py-2">Tugas</th><th className="px-3 py-2">Jenis</th>
                  <th className="px-3 py-2">Diberikan oleh</th><th className="px-3 py-2">Prioritas</th>
                  <th className="px-3 py-2">Deadline</th><th className="px-3 py-2">Status</th><th />
                </tr>
              </thead>
              <tbody>
                {list.data.data.map((t) => (
                  <tr key={t.id} className="border-t">
                    <td className="px-3 py-2">
                      <div className="font-medium">{t.judul}</div>
                      <div className="text-xs text-slate-500">{t.proyek_nama ?? '—'}</div>
                    </td>
                    <td className="px-3 py-2">{label(t.jenis_tugas)}</td>
                    <td className="px-3 py-2">{t.diberikan_oleh_saya ? 'Saya sendiri' : t.diberikan_oleh_nama}</td>
                    <td className="px-3 py-2"><Badge tone={t.prioritas}>{label(t.prioritas)}</Badge></td>
                    <td className="px-3 py-2">{tgl(t.deadline)}</td>
                    <td className="px-3 py-2">
                      {t.terlambat ? <Badge tone="terlambat">Terlambat</Badge> : null}{' '}
                      {can('tugas_saya', 'ubah') ? (
                        <select
                          className="rounded border border-slate-300 px-1 py-0.5 text-xs"
                          value={t.status}
                          onChange={(e) => ubah.mutate({ id: t.id, status: e.target.value })}
                        >
                          {STATUS.map((s) => <option key={s} value={s}>{label(s)}</option>)}
                        </select>
                      ) : <Badge tone={t.status}>{label(t.status)}</Badge>}
                    </td>
                    <td className="px-3 py-2 text-right">
                      {can('tugas_saya', 'ubah') && (
                        <button className="text-xs text-red-600 hover:underline" onClick={() => confirm('Hapus tugas ini?') && hapus.mutate(t.id)}>Hapus</button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <Pagination meta={list.data?.meta} onPage={setPage} />
      </Card>
      {open && <TugasForm onClose={() => setOpen(false)} />}
    </div>
  )
}

export function TugasSelesai() {
  const [page, setPage] = useState(1)
  const [jenis, setJenis] = useState('')
  const [urut, setUrut] = useState('terbaru')
  const [bulan, setBulan] = useState(iso(new Date()).slice(0, 7))
  const params = { bulan, jenis, urut }

  const ringkas = useQuery({
    queryKey: ['tugas-selesai', 'ringkasan', params],
    queryFn: () => get<{ total: number; bug_fixing: number; development: number; tepat_waktu: number }>('/api/tugas/selesai/ringkasan', { bulan, jenis }),
  })
  const list = useQuery({
    queryKey: ['tugas-selesai', 'list', page, params],
    queryFn: () => getList<Tugas>('/api/tugas/selesai', { page, ...params }),
    placeholderData: keepPreviousData,
  })
  const r = ringkas.data

  return (
    <div className="space-y-4">
      <PageHeader title="Tugas Selesai" subtitle="Riwayat tugas yang sudah kamu selesaikan" />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Total Selesai" value={r?.total ?? '–'} />
        <Stat label="Bug Fixing" value={r?.bug_fixing ?? '–'} />
        <Stat label="Development" value={r?.development ?? '–'} />
        <Stat label="Tepat Waktu" value={r ? `${r.tepat_waktu} dari ${r.total}` : '–'} />
      </div>
      <Card>
        <div className="mb-3 flex flex-wrap gap-2">
          <Input type="month" className="!w-auto" value={bulan} onChange={(e) => { setBulan(e.target.value); setPage(1) }} />
          <Select className="!w-auto" value={jenis} onChange={(e) => { setJenis(e.target.value); setPage(1) }}>
            <option value="">Semua jenis tugas</option>
            <option value="development">Development</option>
            <option value="bug_fixing">Bug Fixing</option>
            <option value="lainnya">Lainnya</option>
          </Select>
          <Select className="!w-auto" value={urut} onChange={(e) => setUrut(e.target.value)}>
            <option value="terbaru">Terbaru</option>
            <option value="terlama">Terlama</option>
          </Select>
        </div>
        {list.isLoading && <Spinner />}
        {list.isError && <ErrorBox msg={errorMessage(list.error)} />}
        {list.data && list.data.data.length === 0 && <Empty>Belum ada tugas selesai pada periode ini.</Empty>}
        <div className="divide-y">
          {list.data?.data.map((t) => (
            <div key={t.id} className="flex items-center justify-between gap-3 py-3 text-sm">
              <div>
                <div className="font-medium">{t.judul}</div>
                <div className="text-xs text-slate-500">{t.proyek_nama ?? '—'} · {label(t.jenis_tugas)}</div>
              </div>
              <div className="text-right text-xs text-slate-500">
                Selesai {tgl(t.tanggal_selesai)}
                <div>{t.ketepatan ? <Badge tone={t.ketepatan.hari > 0 ? 'terlambat' : 'selesai'}>{t.ketepatan.label}</Badge> : null}</div>
              </div>
            </div>
          ))}
        </div>
        <Pagination meta={list.data?.meta} onPage={setPage} />
      </Card>
    </div>
  )
}
