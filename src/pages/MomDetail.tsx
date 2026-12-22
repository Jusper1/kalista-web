import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { download, errorMessage, get, send } from '@/lib/api'
import { useAuth } from '@/auth/AuthContext'
import { Avatar, Button, ErrorBox, HeaderIconButton, Notice, PageHeader, Spinner } from '@/components/ui'
import { Icon } from '@/components/icons'
import { jam, tgl, tglPanjang } from '@/lib/format'

export interface MomData {
  id: number
  event_id: number
  judul_event: string
  tanggal: string
  jam_mulai: string | null
  jam_selesai: string | null
  tempat: string | null
  agenda: string | null
  pembahasan: string[] | null
  notulen_id: number
  notulen_nama: string
  status: string
  dibagikan_at: string | null
  peserta: { user_id: number; nama: string; status_kehadiran: string }[] | null
  keputusan: { id: number; urutan: number; keputusan: string; pic_id: number; pic_nama: string; tenggat: string }[] | null
}

const tglPanjangStr = (s: string) => new Date(`${s.slice(0, 10)}T00:00`).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })
const KEHADIRAN: Record<string, string> = { izin: 'Izin', tidak_hadir: 'Tidak hadir' }

export default function MomDetail() {
  const { id } = useParams()
  const nav = useNavigate()
  const { can } = useAuth()
  const qc = useQueryClient()
  const [msg, setMsg] = useState('')
  const key = ['mom', id]
  const q = useQuery({ queryKey: key, queryFn: () => get<MomData>(`/api/mom/${id}`) })
  const done = () => qc.invalidateQueries({ queryKey: ['mom'] })
  const share = useMutation({ mutationFn: () => send('post', `/api/mom/${id}/share`), onSuccess: done, onError: (e) => setMsg(errorMessage(e)) })
  const hapus = useMutation({
    mutationFn: () => send('delete', `/api/mom/${id}`),
    onSuccess: () => {
      done()
      nav('/mom')
    },
    onError: (e) => setMsg(errorMessage(e)),
  })

  if (q.isLoading) return <Spinner />
  if (q.isError || !q.data) return <ErrorBox msg={errorMessage(q.error)} />
  const d = q.data
  const draft = d.status === 'draft'
  const peserta = d.peserta ?? []
  const info = [
    ['Tanggal', tglPanjangStr(d.tanggal)],
    ['Waktu', d.jam_mulai ? `${jam(d.jam_mulai)} s.d. ${jam(d.jam_selesai)} WIB` : 'Seharian'],
    ['Tempat', d.tempat ?? '—'],
    ['Notulen', d.notulen_nama],
  ]

  return (
    <div className="space-y-5">
      <PageHeader
        title={d.judul_event}
        subtitle={<>Notulen rapat dan tindak lanjutnya <span className="mx-1.5 opacity-60">•</span> {tglPanjang()}</>}
        actions={
          <>
            <HeaderIconButton icon="refresh" label="Segarkan" spinning={q.isFetching} onClick={done} />
            <Button variant="light" onClick={() => nav('/mom')}><Icon name="arrowLeft" size={16} /> Kembali ke daftar</Button>
            {draft && can('mom', 'ubah') && (
              <Button variant="light" disabled={share.isPending} onClick={() => confirm('Bagikan MoM ke semua peserta? Setelah dibagikan MoM tidak bisa diubah lagi.') && share.mutate()}>
                <Icon name="checkCircle" size={16} /> {share.isPending ? 'Membagikan…' : 'Bagikan'}
              </Button>
            )}
          </>
        }
      />
      {msg && <ErrorBox msg={msg} />}

      <section className="rounded-2xl bg-slate-100/70 p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-[15px] font-semibold text-slate-800">Detail MoM</h2>
          <div className="flex gap-2">
            {draft && can('mom', 'ubah') && <Button variant="ghost" onClick={() => nav(`/mom/${d.id}/ubah`)}>Edit</Button>}
            <Button onClick={() => download(`/api/mom/${d.id}/download`, `mom-${d.id}.docx`).catch((e) => setMsg(errorMessage(e)))}>Unduh .docx</Button>
          </div>
        </div>

        <div className="space-y-6 rounded-xl bg-white p-6 shadow-sm ring-1 ring-slate-200/70">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h3 className="text-lg font-semibold text-slate-800">{d.judul_event}</h3>
              <p className="mt-1 text-xs text-slate-500">Terhubung ke event di Meeting / Event{d.dibagikan_at ? `, dibagikan ${tgl(d.dibagikan_at)}` : ''}</p>
            </div>
            {draft ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-600"><i className="h-1.5 w-1.5 rounded-full bg-slate-400" /> Draft, belum dibagikan</span>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-3 py-1 text-xs font-medium text-blue-700"><i className="h-1.5 w-1.5 rounded-full bg-blue-500" /> Dibagikan ke {peserta.length} peserta</span>
            )}
          </div>

          <dl className="grid gap-4 rounded-lg bg-slate-50 p-4 text-[13px] sm:grid-cols-4">
            {info.map(([k, v]) => (
              <div key={k}><dt className="text-xs text-slate-500">{k}</dt><dd className="mt-0.5 font-medium text-slate-800">{v}</dd></div>
            ))}
          </dl>

          <div>
            <h4 className="mb-1.5 text-[13px] font-semibold text-slate-800">Agenda</h4>
            <p className="whitespace-pre-line text-[13px] text-slate-600">{d.agenda || <span className="text-slate-400">Belum ada agenda.</span>}</p>
          </div>

          <div>
            <h4 className="mb-2 text-[13px] font-semibold text-slate-800">Peserta Rapat</h4>
            {peserta.length === 0 && <p className="text-[13px] text-slate-500">Belum ada data kehadiran.</p>}
            <div className="flex flex-wrap gap-2">
              {peserta.map((p) => (
                <span key={p.user_id} className="inline-flex items-center gap-2 rounded-full border border-slate-200 py-1 pl-1 pr-3 text-[13px] text-slate-700">
                  <Avatar nama={p.nama} size="sm" />
                  {p.nama}
                  {KEHADIRAN[p.status_kehadiran] && <span className="text-xs text-amber-600">· {KEHADIRAN[p.status_kehadiran]}</span>}
                </span>
              ))}
            </div>
          </div>

          <div>
            <h4 className="mb-2 text-[13px] font-semibold text-slate-800">Pembahasan</h4>
            {(d.pembahasan ?? []).length === 0 ? <p className="text-[13px] text-slate-400">Belum ada pembahasan.</p> : (
              <ol className="list-decimal space-y-1.5 pl-5 text-[13px] text-slate-700">
                {(d.pembahasan ?? []).map((p, i) => <li key={i} className="pl-1">{p}</li>)}
              </ol>
            )}
          </div>

          <div>
            <h4 className="mb-2 text-[13px] font-semibold text-slate-800">Kesimpulan / Keputusan</h4>
            {(d.keputusan ?? []).length === 0 ? <p className="text-[13px] text-slate-400">Belum ada keputusan.</p> : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[520px] text-left text-[13px]">
                  <thead><tr className="bg-slate-50 text-xs text-slate-500"><th className="rounded-l-lg px-4 py-2.5 font-medium">Keputusan</th><th className="px-4 py-2.5 font-medium">PIC</th><th className="rounded-r-lg px-4 py-2.5 font-medium">Tenggat</th></tr></thead>
                  <tbody>
                    {(d.keputusan ?? []).map((k) => (
                      <tr key={k.id} className="border-t border-slate-100">
                        <td className="px-4 py-3.5 text-slate-800">{k.keputusan}</td>
                        <td className="whitespace-nowrap px-4 py-3.5 text-slate-600">{k.pic_nama}</td>
                        <td className="whitespace-nowrap px-4 py-3.5 text-slate-600">{tgl(k.tenggat)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <Notice tone="info">Hanya {peserta.length} peserta yang diundang ke meeting ini yang bisa melihat MoM. Unduhan memakai template MoM KUT.</Notice>
        </div>
      </section>

      {draft && can('mom', 'hapus') && (
        <div className="flex justify-end">
          <Button variant="danger" disabled={hapus.isPending} onClick={() => confirm('Hapus MoM ini?') && hapus.mutate()}>Hapus MoM</Button>
        </div>
      )}
    </div>
  )
}