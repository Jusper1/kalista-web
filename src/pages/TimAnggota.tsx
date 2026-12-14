import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { errorMessage, get, send } from '@/lib/api'
import { useAuth } from '@/auth/AuthContext'
import { useOptions } from '@/api/options'
import TaskEditModal from '@/components/TaskEditModal'
import { Avatar, Badge, Empty, ErrorBox, Modal, Select, Spinner } from '@/components/ui'
import { label, tgl } from '@/lib/format'

interface MemberTask {
  id: number
  judul: string
  jenis_tugas: string
  prioritas: string
  proyek_nama: string | null
  diberikan_oleh_nama: string
  deadline: string
  tanggal_selesai: string | null
  status: string
  terlambat: boolean
  bisa_diubah: boolean
}
interface Member {
  id: number
  name: string
  email: string
  no_hp: string | null
  jabatan: string | null
  tim_id: number | null
  nama_tim: string | null
  nama_role: string | null
  ringkasan: { aktif: number; dikerjakan: number; terlambat: number; selesai_bulan_ini: number }
  tugas_aktif: MemberTask[]
  tugas_selesai: MemberTask[]
}

function Angka({ k, v, danger }: { k: string; v: number; danger?: boolean }) {
  return (
    <div className="rounded-lg border px-3 py-2">
      <div className="text-xs text-slate-500">{k}</div>
      <div className={`text-xl font-semibold ${danger && v > 0 ? 'text-red-600' : ''}`}>{v}</div>
    </div>
  )
}

/** Profil singkat anggota + semua tugasnya; tugas bisa diubah dari sini. */
export default function TimAnggota({ userId, onClose }: { userId: number; onClose: () => void }) {
  const { can } = useAuth()
  const qc = useQueryClient()
  const tim = useOptions('tim')
  const [tab, setTab] = useState<'aktif' | 'selesai'>('aktif')
  const [edit, setEdit] = useState<number | null>(null)
  const [msg, setMsg] = useState('')
  const key = ['tim-anggota', userId]

  const q = useQuery({ queryKey: key, queryFn: () => get<Member>(`/api/tim/anggota/${userId}`) })
  const refresh = () => {
    qc.invalidateQueries({ queryKey: key })
    qc.invalidateQueries({ queryKey: ['tugas'] })
    qc.invalidateQueries({ queryKey: ['tim-beban'] })
  }
  const pindah = useMutation({
    mutationFn: (timId: number | null) => send('put', `/api/tim/anggota/${userId}/tim`, { tim_id: timId }),
    onSuccess: () => {
      refresh()
      qc.invalidateQueries({ queryKey: ['karyawan-tim'] })
      qc.invalidateQueries({ queryKey: ['availability'] })
    },
    onError: (e) => setMsg(errorMessage(e)),
  })
  const ubahStatus = useMutation({
    mutationFn: ({ id, status }: { id: number; status: string }) => send('put', `/api/tugas/${id}/status`, { status }),
    onSuccess: refresh,
    onError: (e) => setMsg(errorMessage(e)),
  })

  const m = q.data
  const rows = m ? (tab === 'aktif' ? m.tugas_aktif : m.tugas_selesai) : []

  return (
    <Modal title="Detail Anggota" onClose={onClose} wide>
      {q.isLoading && <Spinner />}
      {q.isError && <ErrorBox msg={errorMessage(q.error)} />}
      {m && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <Avatar nama={m.name} />
              <div>
                <div className="font-semibold">{m.name}</div>
                <div className="text-xs text-slate-500">{[m.jabatan, m.nama_role, m.email].filter(Boolean).join(' · ')}</div>
              </div>
            </div>
            <label className="flex items-center gap-2 text-sm">
              <span className="text-slate-500">Tim</span>
              {can('manajemen_tim', 'ubah') ? (
                <Select
                  className="!w-44"
                  value={m.tim_id ?? ''}
                  disabled={pindah.isPending}
                  onChange={(e) => pindah.mutate(e.target.value ? Number(e.target.value) : null)}
                >
                  <option value="">Tanpa tim</option>
                  {tim.data?.map((t) => <option key={t.id} value={t.id}>{String(t.nama_tim)}</option>)}
                </Select>
              ) : (
                <Badge>{m.nama_tim ?? 'Tanpa tim'}</Badge>
              )}
            </label>
          </div>
          {msg && <ErrorBox msg={msg} />}

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <Angka k="Tugas aktif" v={m.ringkasan.aktif} />
            <Angka k="Sedang dikerjakan" v={m.ringkasan.dikerjakan} />
            <Angka k="Terlambat" v={m.ringkasan.terlambat} danger />
            <Angka k="Selesai bulan ini" v={m.ringkasan.selesai_bulan_ini} />
          </div>

          <div className="flex gap-2 border-b">
            {(['aktif', 'selesai'] as const).map((t) => (
              <button
                key={t}
                onClick={() => setTab(t)}
                className={`-mb-px border-b-2 px-3 py-2 text-sm ${tab === t ? 'border-brand font-medium text-brand' : 'border-transparent text-slate-500'}`}
              >
                {t === 'aktif' ? `Tugas aktif (${m.tugas_aktif.length})` : 'Selesai terbaru'}
              </button>
            ))}
          </div>

          {rows.length === 0 && <Empty>{tab === 'aktif' ? 'Tidak ada tugas aktif.' : 'Belum ada tugas selesai.'}</Empty>}
          {rows.length > 0 && (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-slate-500">
                  <tr>
                    <th className="px-3 py-2">Tugas</th>
                    <th className="px-3 py-2">Prioritas</th>
                    <th className="px-3 py-2">{tab === 'aktif' ? 'Deadline' : 'Selesai'}</th>
                    <th className="px-3 py-2">Status</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {rows.map((t) => (
                    <tr key={t.id} className="border-t">
                      <td className="px-3 py-2">
                        <div className="font-medium">{t.judul}</div>
                        <div className="text-xs text-slate-500">{t.proyek_nama ?? 'Tanpa project'} · dari {t.diberikan_oleh_nama}</div>
                      </td>
                      <td className="px-3 py-2"><Badge tone={t.prioritas}>{label(t.prioritas)}</Badge></td>
                      <td className="px-3 py-2 text-xs">
                        {tgl(tab === 'aktif' ? t.deadline : t.tanggal_selesai)}
                        {t.terlambat && <div className="text-red-600">Terlambat</div>}
                      </td>
                      <td className="px-3 py-2">
                        {t.bisa_diubah ? (
                          <Select
                            className="!w-auto !py-1 text-xs"
                            value={t.status}
                            disabled={ubahStatus.isPending}
                            onChange={(e) => ubahStatus.mutate({ id: t.id, status: e.target.value })}
                            aria-label="Status tugas"
                          >
                            {['belum_mulai', 'dikerjakan', 'selesai'].map((s) => <option key={s} value={s}>{label(s)}</option>)}
                          </Select>
                        ) : (
                          <Badge tone={t.status}>{label(t.status)}</Badge>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2 text-right">
                        {t.bisa_diubah && <button className="text-xs text-brand hover:underline" onClick={() => setEdit(t.id)}>Ubah</button>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <p className="text-xs text-slate-500">Tugas hanya bisa diubah oleh pemberi tugas atau admin.</p>
        </div>
      )}
      {edit && <TaskEditModal taskId={edit} onClose={() => setEdit(null)} />}
    </Modal>
  )
}
