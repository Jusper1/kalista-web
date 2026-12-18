import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { download, errorMessage, get, send } from '@/lib/api'
import { useAuth } from '@/auth/AuthContext'
import { Avatar, Badge, Button, Card, ErrorBox, PageHeader, Spinner } from '@/components/ui'
import { jam, label, tgl } from '@/lib/format'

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

const HADIR_TONE: Record<string, string> = { hadir: 'selesai', izin: 'sedang', tidak_hadir: 'tinggi' }

export default function MomDetail() {
  const { id } = useParams()
  const nav = useNavigate()
  const { can } = useAuth()
  const qc = useQueryClient()
  const [msg, setMsg] = useState('')
  const key = ['mom', id]
  const q = useQuery({ queryKey: key, queryFn: () => get<MomData>(`/api/mom/${id}`) })
  const done = () => {
    qc.invalidateQueries({ queryKey: key })
    qc.invalidateQueries({ queryKey: ['resource', '/api/mom'] })
  }
  const share = useMutation({ mutationFn: () => send('post', `/api/mom/${id}/share`), onSuccess: done, onError: (e) => setMsg(errorMessage(e)) })
  const hapus = useMutation({
    mutationFn: () => send('delete', `/api/mom/${id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['resource', '/api/mom'] })
      nav('/mom')
    },
    onError: (e) => setMsg(errorMessage(e)),
  })

  if (q.isLoading) return <Spinner />
  if (q.isError || !q.data) return <ErrorBox msg={errorMessage(q.error)} />
  const d = q.data
  const draft = d.status === 'draft'
  const peserta = d.peserta ?? []
  const hadir = peserta.filter((p) => p.status_kehadiran === 'hadir').length

  return (
    <div className="space-y-4 mom-page mom-detail">
      <PageHeader
        title={d.judul_event}
        subtitle={`${tgl(d.tanggal)} · ${jam(d.jam_mulai)}–${jam(d.jam_selesai)}${d.tempat ? ` · ${d.tempat}` : ''}`}
        actions={
          <>
            {draft && can('mom', 'ubah') && <Button variant="ghost" className="!text-brand" onClick={() => nav(`/mom/${d.id}/ubah`)}>Ubah</Button>}
            {draft && can('mom', 'ubah') && (
              <Button variant="ghost" className="!text-brand" disabled={share.isPending} onClick={() => confirm('Bagikan MoM ke semua peserta? Setelah dibagikan MoM tidak bisa diubah lagi.') && share.mutate()}>
                {share.isPending ? 'Membagikan…' : 'Bagikan'}
              </Button>
            )}
            <Button variant="ghost" className="!text-brand" onClick={() => download(`/api/mom/${d.id}/download`, `mom-${d.id}.docx`).catch((e) => setMsg(errorMessage(e)))}>Unduh</Button>
            <Link to="/mom" className="rounded-lg bg-white/15 px-3 py-2 text-sm hover:bg-white/25">‹ Kembali</Link>
          </>
        }
      />
      {msg && <ErrorBox msg={msg} />}

      <Card className="grid gap-4 text-sm sm:grid-cols-4">
        <div><div className="text-xs text-slate-500">Status</div><div className="mt-0.5"><Badge tone={d.status}>{label(d.status)}</Badge></div></div>
        <div><div className="text-xs text-slate-500">Notulen</div><div className="mt-0.5">{d.notulen_nama}</div></div>
        <div><div className="text-xs text-slate-500">Kehadiran</div><div className="mt-0.5">{hadir} dari {peserta.length} hadir</div></div>
        <div><div className="text-xs text-slate-500">Dibagikan</div><div className="mt-0.5">{d.dibagikan_at ? tgl(d.dibagikan_at) : 'Belum'}</div></div>
      </Card>

      <Card>
        <h2 className="mb-2 font-semibold">Agenda dan pembahasan</h2>
        <p className="whitespace-pre-line text-sm">{d.agenda || <span className="text-slate-400">Belum ada agenda.</span>}</p>
        {(d.pembahasan ?? []).length > 0 && (
          <ol className="mt-3 list-decimal space-y-1 pl-5 text-sm">
            {(d.pembahasan ?? []).map((p, i) => <li key={i}>{p}</li>)}
          </ol>
        )}
      </Card>

      <Card>
        <h2 className="mb-2 font-semibold">Kehadiran</h2>
        {peserta.length === 0 && <p className="text-sm text-slate-500">Belum ada data kehadiran.</p>}
        {peserta.map((p) => (
          <div key={p.user_id} className="flex items-center justify-between border-t py-2 text-sm first:border-0">
            <span className="flex items-center gap-2"><Avatar nama={p.nama} />{p.nama}</span>
            <Badge tone={HADIR_TONE[p.status_kehadiran]}>{label(p.status_kehadiran)}</Badge>
          </div>
        ))}
      </Card>

      <Card>
        <h2 className="mb-2 font-semibold">Keputusan dan tindak lanjut</h2>
        {(d.keputusan ?? []).length === 0 && <p className="text-sm text-slate-500">Belum ada keputusan.</p>}
        {(d.keputusan ?? []).length > 0 && (
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-slate-500"><tr><th className="px-3 py-2">#</th><th className="px-3 py-2">Keputusan</th><th className="px-3 py-2">PIC</th><th className="px-3 py-2">Tenggat</th></tr></thead>
            <tbody>
              {(d.keputusan ?? []).map((k) => (
                <tr key={k.id} className="border-t"><td className="px-3 py-2">{k.urutan}</td><td className="px-3 py-2">{k.keputusan}</td><td className="px-3 py-2">{k.pic_nama}</td><td className="px-3 py-2">{tgl(k.tenggat)}</td></tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>

      {can('mom', 'hapus') && (
        <div className="flex justify-end">
          <Button variant="danger" disabled={hapus.isPending} onClick={() => confirm('Hapus MoM ini?') && hapus.mutate()}>Hapus MoM</Button>
        </div>
      )}
    </div>
  )
}
