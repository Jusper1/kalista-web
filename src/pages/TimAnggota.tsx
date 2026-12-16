import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { errorMessage, get, send } from '@/lib/api'
import { useAuth } from '@/auth/AuthContext'
import { useOptions } from '@/api/options'
import TaskEditModal from '@/components/TaskEditModal'
import TugasFormModal from '@/components/TugasFormModal'
import TugasUpdateModal from '@/components/TugasUpdateModal'
import RowMenu from '@/components/RowMenu'
import { Avatar, Badge, ErrorBox, Select, Spinner } from '@/components/ui'
import { Icon } from '@/components/icons'
import { rentangTgl, tgl } from '@/lib/format'
import { BATAS_TUGAS } from '@/lib/jadwal'
import { STATUS_LABEL } from '@/lib/tugas'

interface MemberTask {
  id: number
  judul: string
  prioritas: string
  proyek_nama: string | null
  diberikan_oleh_id: number
  diberikan_oleh_nama: string
  tanggal_mulai: string | null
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
  jabatan: string | null
  tim_id: number | null
  nama_tim: string | null
  nama_role: string | null
  ringkasan: { aktif: number; dikerjakan: number; terlambat: number; selesai_bulan_ini: number }
  tugas_aktif: MemberTask[]
  tugas_selesai: MemberTask[]
}

export interface StatusAnggota {
  /** kunci badge: tersedia | meeting | wfh | cuti | dinas */
  state: string
  teks: string
}

function Angka({ v, k, merah }: { v: number; k: string; merah?: boolean }) {
  return (
    <div className="flex-1 px-4 first:pl-0">
      <div className={`text-xl font-semibold ${merah && v > 0 ? 'text-red-600' : 'text-slate-800'}`}>{v}</div>
      <div className="text-xs text-slate-500">{k}</div>
    </div>
  )
}

const TITIK: Record<string, string> = { tersedia: 'bg-brand', meeting: 'bg-blue-500', wfh: 'bg-amber-500', cuti: 'bg-slate-400', dinas: 'bg-sky-500' }

/** Panel samping anggota: ringkasan, daftar tugas, beban, dan aksi cepat. */
export default function TimAnggota({ userId, status, onClose }: { userId: number; status?: StatusAnggota; onClose: () => void }) {
  const { can } = useAuth()
  const nav = useNavigate()
  const qc = useQueryClient()
  const tim = useOptions('tim')
  const [tab, setTab] = useState<'aktif' | 'selesai'>('aktif')
  const [update, setUpdate] = useState<number | null>(null)
  const [ubah, setUbah] = useState<number | null>(null)
  const [buat, setBuat] = useState(false)
  const [msg, setMsg] = useState('')

  const q = useQuery({ queryKey: ['tim-anggota', userId], queryFn: () => get<Member>(`/api/tim/anggota/${userId}`) })
  const pindah = useMutation({
    mutationFn: (timId: number | null) => send('put', `/api/tim/anggota/${userId}/tim`, { tim_id: timId }),
    onSuccess: () => {
      ;['tim-anggota', 'karyawan-tim', 'availability', 'tim-beban'].forEach((k) => qc.invalidateQueries({ queryKey: [k] }))
    },
    onError: (e) => setMsg(errorMessage(e)),
  })

  useEffect(() => {
    const h = (e: KeyboardEvent) => e.key === 'Escape' && !update && !ubah && !buat && onClose()
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [onClose, update, ubah, buat])

  const m = q.data
  const rows = m ? (tab === 'aktif' ? m.tugas_aktif : m.tugas_selesai) : []
  const aktif = m?.ringkasan.aktif ?? 0
  const persen = Math.min(100, (aktif / BATAS_TUGAS) * 100)
  const padat = aktif >= BATAS_TUGAS * 0.8
  const depan = m?.name.split(/\s+/)[0] ?? ''

  const baris = (t: MemberTask) => {
    const pribadi = t.diberikan_oleh_id === userId
    if (tab === 'selesai') return `${pribadi ? 'Tugas pribadi' : `Dari ${t.diberikan_oleh_nama}`} · Selesai ${tgl(t.tanggal_selesai)}`
    const dl = t.terlambat ? null : t.tanggal_mulai ? `Deadline ${rentangTgl(t.tanggal_mulai, t.deadline)}` : `Deadline ${tgl(t.deadline)}`
    return (
      <>
        {pribadi ? 'Tugas pribadi' : `Dari ${t.diberikan_oleh_nama}`}
        {' · '}
        {t.terlambat ? <span className="font-medium text-red-600">Lewat {tgl(t.deadline)}</span> : dl}
      </>
    )
  }

  return (
    <>
    <div className="fixed inset-0 z-40 flex justify-end bg-slate-900/45" onMouseDown={onClose}>
      <aside className="flex h-full w-full max-w-[440px] flex-col bg-white shadow-2xl" onMouseDown={(e) => e.stopPropagation()} aria-label="Detail anggota">
        {q.isLoading && <Spinner />}
        {q.isError && <div className="p-5"><ErrorBox msg={errorMessage(q.error)} /></div>}
        {m && (
          <>
            <div className="flex items-start gap-3 px-5 pb-4 pt-5">
              <Avatar nama={m.name} size="xl" warna />
              <div className="min-w-0 flex-1">
                <h2 className="truncate text-lg font-semibold leading-tight text-slate-800">{m.name}</h2>
                <p className="truncate text-[13px] text-slate-500">{[m.jabatan ?? m.nama_role, m.nama_tim ? `Tim ${m.nama_tim.replace(/^Tim\s+/i, '')}` : null].filter(Boolean).join(', ')}</p>
                {status && (
                  <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-600">
                    <i className={`h-2 w-2 rounded-full ${TITIK[status.state] ?? 'bg-slate-400'}`} /> {status.teks}
                  </p>
                )}
              </div>
              <button onClick={onClose} className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700" aria-label="Tutup"><Icon name="x" size={18} /></button>
            </div>

            <div className="flex divide-x divide-slate-200 px-5 pb-4">
              <Angka v={m.ringkasan.aktif} k="tugas aktif" />
              <Angka v={m.ringkasan.selesai_bulan_ini} k="selesai bulan ini" />
              <Angka v={m.ringkasan.terlambat} k="lewat deadline" merah />
            </div>

            <div className="flex-1 overflow-y-auto border-t border-slate-100 px-5 py-4">
              {msg && <div className="mb-3"><ErrorBox msg={msg} /></div>}
              {can('manajemen_tim', 'ubah') && (
                <label className="mb-4 flex items-center gap-2 text-[13px]">
                  <span className="text-slate-500">Tim</span>
                  <Select className="!w-44 !py-1.5" value={m.tim_id ?? ''} disabled={pindah.isPending} onChange={(e) => pindah.mutate(e.target.value ? Number(e.target.value) : null)}>
                    <option value="">Tanpa tim</option>
                    {tim.data?.map((t) => <option key={t.id} value={t.id}>{String(t.nama_tim)}</option>)}
                  </Select>
                </label>
              )}

              <div className="mb-2 flex gap-2">
                {(['aktif', 'selesai'] as const).map((t) => {
                  const n = t === 'aktif' ? m.tugas_aktif.length : m.tugas_selesai.length
                  const on = tab === t
                  return (
                    <button key={t} onClick={() => setTab(t)} className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[13px] font-medium ${on ? 'bg-brand text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}>
                      {t === 'aktif' ? 'Aktif' : 'Selesai'}
                      <span className={`rounded-full px-1.5 text-[11px] ${on ? 'bg-white/25' : 'bg-white text-slate-500'}`}>{n}</span>
                    </button>
                  )
                })}
              </div>

              {rows.length === 0 && <p className="py-10 text-center text-sm text-slate-500">{tab === 'aktif' ? 'Tidak ada tugas aktif.' : 'Belum ada tugas selesai.'}</p>}
              <ul className="divide-y divide-slate-100">
                {rows.map((t) => {
                  const st = t.terlambat ? 'terlambat' : t.status
                  return (
                    <li key={t.id} className="flex items-start gap-2 py-3">
                      <div className="min-w-0 flex-1">
                        <div className="text-[13.5px] font-semibold text-slate-800">{t.judul}</div>
                        <div className="text-xs text-slate-500">{t.proyek_nama ?? 'Tanpa proyek'}</div>
                        <div className="text-xs text-slate-500">{baris(t)}</div>
                      </div>
                      <Badge tone={st} dot>{STATUS_LABEL[st] ?? st}</Badge>
                      {t.bisa_diubah ? (
                        <RowMenu items={[
                          ...(tab === 'aktif' ? [{ label: 'Update status', icon: 'play' as const, onClick: () => setUpdate(t.id) }] : []),
                          { label: 'Ubah tugas', icon: 'edit' as const, onClick: () => setUbah(t.id) },
                        ]} />
                      ) : <span className="w-8" />}
                    </li>
                  )
                })}
              </ul>

              <div className="mt-4 border-t border-slate-100 pt-4">
                <div className="flex items-center justify-between text-[13px]">
                  <b className="text-slate-800">Beban tugas</b>
                  <span className="text-slate-500">{aktif} dari {BATAS_TUGAS} tugas aktif</span>
                </div>
                <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100">
                  <div className={`h-full rounded-full ${padat ? 'bg-red-500' : 'bg-brand'}`} style={{ width: `${persen}%` }} />
                </div>
                <p className="mt-2 text-xs text-slate-500">
                  {padat ? `${depan} sudah mendekati batas. Pertimbangkan membagi tugas baru ke anggota lain.` : `${depan} masih punya ruang untuk ${Math.max(0, BATAS_TUGAS - aktif)} tugas lagi.`}
                </p>
              </div>
            </div>

            <div className="flex gap-3 border-t border-slate-100 p-4">
              <button onClick={() => nav('/penjadwalan?view=orang')} className="flex-1 rounded-lg bg-[#d6efec] px-4 py-2.5 text-sm font-medium text-brand hover:bg-[#c3e8e4]">Lihat jadwal</button>
              {can('tugas_saya', 'buat') && (
                <button onClick={() => setBuat(true)} className="flex-[1.4] truncate rounded-lg bg-brand px-4 py-2.5 text-sm font-medium text-white hover:bg-brand-dark">Buat tugas untuk {depan}</button>
              )}
            </div>
          </>
        )}
      </aside>
    </div>
    {/* modal di luar backdrop agar klik overlay modal tidak ikut menutup panel */}
    {update && <TugasUpdateModal taskId={update} onClose={() => setUpdate(null)} />}
    {ubah && <TaskEditModal taskId={ubah} onClose={() => setUbah(null)} />}
    {buat && <TugasFormModal defaultPenerima={[userId]} onClose={() => setBuat(false)} />}
    </>
  )
}