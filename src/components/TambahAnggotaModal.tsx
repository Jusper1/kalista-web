import { useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { errorMessage, getList, send } from '@/lib/api'
import { useOptions } from '@/api/options'
import { Button, ErrorBox, Field, Modal, Notice, Select } from '@/components/ui'
import SearchSelect from '@/components/SearchSelect'

interface Kary {
  id: number
  nama_karyawan: string
  jabatan: string | null
  nik?: string | null
}

/** Tambah anggota: pilih karyawan (HRIS) yang belum punya akun Kalista, tentukan role dan tim. */
export default function TambahAnggotaModal({ onClose }: { onClose: () => void }) {
  const qc = useQueryClient()
  const kary = useQuery({
    queryKey: ['karyawan-perlu-role'],
    queryFn: () => getList<Kary>('/api/karyawan', { status: 'perlu_role', per_page: 100 }),
  })
  const roles = useQuery({ queryKey: ['roles-all'], queryFn: () => getList<{ id: number; nama_role: string }>('/api/roles', { per_page: 100 }) })
  const tim = useOptions('tim')
  const [karyId, setKaryId] = useState('')
  const [roleId, setRoleId] = useState('')
  const [timId, setTimId] = useState('')
  const [err, setErr] = useState('')
  const [sandi, setSandi] = useState<string | null>(null)

  const opsi = useMemo(
    () => (kary.data?.data ?? []).map((k) => ({ value: String(k.id), label: k.nama_karyawan, sub: [k.nik, k.jabatan].filter(Boolean).join(' · ') })),
    [kary.data],
  )

  const simpan = useMutation({
    mutationFn: () => send<{ password_sementara?: string }>('put', `/api/karyawan/${karyId}/role`, { role_id: Number(roleId), tim_id: timId ? Number(timId) : null }),
    onSuccess: (r) => {
      ;['resource', 'karyawan-perlu-role', 'karyawan-tim', 'availability', 'tim-beban', 'options'].forEach((k) => qc.invalidateQueries({ queryKey: [k] }))
      if (r.password_sementara) setSandi(r.password_sementara)
      else onClose()
    },
    onError: (e) => setErr(errorMessage(e)),
  })
  const submit = (e: FormEvent) => {
    e.preventDefault()
    setErr('')
    if (!karyId) return setErr('Pilih karyawan terlebih dahulu')
    simpan.mutate()
  }

  if (sandi) {
    return (
      <Modal title="Anggota ditambahkan" subtitle="Akun Kalista sudah dibuat" onClose={onClose} footer={<Button onClick={onClose}>Selesai</Button>}>
        <p className="mb-3 text-sm text-slate-600">Berikan password sementara ini ke karyawan (hanya tampil sekali):</p>
        <code className="block rounded-lg bg-slate-100 p-3 text-base">{sandi}</code>
      </Modal>
    )
  }

  return (
    <Modal
      title="Tambah anggota"
      subtitle="Pilih karyawan dari Marissa lalu atur role dan tim"
      onClose={onClose}
      footer={
        <>
          <Button type="button" variant="ghost" onClick={onClose}>Batal</Button>
          <Button type="submit" form="form-tambah-anggota" disabled={simpan.isPending}>{simpan.isPending ? 'Menyimpan…' : 'Tambah anggota'}</Button>
        </>
      }
    >
      <form id="form-tambah-anggota" onSubmit={submit} className="space-y-4">
        {err && <ErrorBox msg={err} />}
        {kary.isError && <ErrorBox msg={errorMessage(kary.error)} />}
        <Field label="Karyawan">
          <SearchSelect
            options={opsi}
            value={karyId}
            onChange={setKaryId}
            placeholder="Cari nama atau NIK…"
            empty={kary.isLoading ? 'Memuat…' : 'Semua karyawan aktif sudah punya akun.'}
          />
        </Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Role Kalista">
            <Select value={roleId} onChange={(e) => setRoleId(e.target.value)} required>
              <option value="">Pilih role</option>
              {roles.data?.data.map((r) => <option key={r.id} value={r.id}>{r.nama_role}</option>)}
            </Select>
          </Field>
          <Field label="Tim">
            <Select value={timId} onChange={(e) => setTimId(e.target.value)}>
              <option value="">Tanpa tim</option>
              {tim.data?.map((t) => <option key={t.id} value={t.id}>{String(t.nama_tim)}</option>)}
            </Select>
          </Field>
        </div>
        <Notice tone="info">Nama, NIK, jabatan, dan divisi diambil otomatis dari Marissa.</Notice>
      </form>
    </Modal>
  )
}