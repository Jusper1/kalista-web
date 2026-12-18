import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { download, errorMessage, get, send } from '@/lib/api'
import { useAuth } from '@/auth/AuthContext'
import { useBlobUrl } from '@/components/useBlobUrl'
import { Badge, Button, Card, ErrorBox, PageHeader, Spinner, Textarea } from '@/components/ui'
import { tgl } from '@/lib/format'
import { STATUS_AKTIVITAS, STATUS_WFH, hariTgl, jamKerja } from '@/lib/wfh'
import type { Persetujuan, WfhRow } from '@/lib/wfh'

interface Detail extends WfhRow {
  kendala: string | null
  rencana_besok: string | null
  tanda_tangan_url: string | null
  aktivitas: { id: number; task_judul: string | null; jam_mulai: string; jam_selesai: string; deskripsi: string; status_aktivitas: string }[]
  lampiran: { id: number; nama_file: string; ukuran: number }[]
}

const AKSI_LABEL: Record<string, string> = { menunggu: 'Menunggu', disetujui: 'Disetujui', perlu_revisi: 'Perlu revisi' }
const waktu = (s: string | null) => (s ? `${tgl(s.slice(0, 10))}, ${s.slice(11, 16)}` : '')

function Kolom({ judul, nama, jabatan, info, ttd }: { judul: string; nama: string; jabatan?: string | null; info: string; ttd: 'gambar' | 'tertanda' | 'menunggu' }) {
  const img = useBlobUrl(ttd === 'gambar' ? '/api/me/tanda-tangan/file' : null)
  return (
    <div className="text-center text-xs">
      <div className="text-slate-500">{judul}</div>
      <div className="mx-auto my-2 flex h-16 items-center justify-center">
        {ttd === 'gambar' && img ? <img src={img} alt="" className="max-h-16" /> : ttd === 'menunggu' ? <span className="text-slate-400">Menunggu tanda tangan</span> : <span className="text-brand">✓ Tertanda</span>}
      </div>
      <div className="font-semibold text-slate-800">{nama}</div>
      {jabatan && <div className="text-slate-500">{jabatan}</div>}
      <div className="text-slate-400">{info}</div>
    </div>
  )
}

export default function WfhDetail() {
  const { id } = useParams()
  const nav = useNavigate()
  const qc = useQueryClient()
  const { me } = useAuth()
  const [catatan, setCatatan] = useState('')
  const [err, setErr] = useState('')

  const q = useQuery({ queryKey: ['wfh', id], queryFn: () => get<Detail>(`/api/wfh/${id}`) })
  const aksi = useMutation({
    mutationFn: (a: 'disetujui' | 'perlu_revisi') => send('post', `/api/wfh/${id}/approve`, { aksi: a, catatan: catatan.trim() || null }),
    onSuccess: () => {
      setErr('')
      setCatatan('')
      qc.invalidateQueries({ queryKey: ['wfh'] })
      qc.invalidateQueries({ queryKey: ['resource', '/api/wfh'] })
    },
    onError: (e) => setErr(errorMessage(e)),
  })
  const hapus = useMutation({
    mutationFn: () => send('delete', `/api/wfh/${id}`),
    onSuccess: () => nav('/wfh'),
    onError: (e) => setErr(errorMessage(e)),
  })

  if (q.isLoading) return <Spinner />
  if (q.isError || !q.data) return <ErrorBox msg={errorMessage(q.error)} />
  const d = q.data
  const alur: Persetujuan[] = d.persetujuan ?? []
  const milik = d.user_id === me?.id
  const bolehUbah = milik && (d.status === 'draft' || d.status === 'perlu_revisi')
  const giliran = alur.find((a) => a.approver_id === me?.id && a.status === 'menunggu' && alur.every((x) => x.urutan >= a.urutan || x.status === 'disetujui'))

  return (
    <div className="space-y-4 wfh-page wfh-detail">
      <PageHeader
        title={`Laporan WFH, ${hariTgl(d.tanggal)}`}
        subtitle={`${milik ? 'Laporan kamu' : `Diajukan ${d.nama}`} · ${STATUS_WFH[d.status] ?? d.status}`}
        actions={
          <>
            <Link to="/wfh" className="rounded-lg bg-white/15 px-3 py-2 text-sm hover:bg-white/25">← Kembali</Link>
            <button disabled title="Unduh PDF tersedia setelah modul dokumen selesai" className="cursor-not-allowed rounded-lg bg-white/10 px-3 py-2 text-sm text-white/60">Unduh PDF</button>
          </>
        }
      />
      {err && <ErrorBox msg={err} />}
      <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
        <Card className="space-y-4 !p-6">
          <div className="text-center">
            <div className="text-xs text-slate-500">PT Kinarya Utama Teknik</div>
            <h2 className="text-lg font-semibold">Laporan Work From Home</h2>
            <div className="text-sm text-slate-500">{hariTgl(d.tanggal)}</div>
          </div>
          <dl className="grid gap-2 rounded-lg bg-slate-50 p-3 text-sm sm:grid-cols-3">
            <div><dt className="text-xs text-slate-500">Nama</dt><dd className="font-medium">{d.nama}</dd></div>
            <div><dt className="text-xs text-slate-500">Jam kerja</dt><dd className="font-medium">{d.jam_mulai} s.d. {d.jam_selesai}, {jamKerja(d.jam_mulai, d.jam_selesai)}</dd></div>
            <div><dt className="text-xs text-slate-500">Lokasi kerja</dt><dd className="font-medium">{d.lokasi_kerja ?? '-'}</dd></div>
          </dl>
          <div>
            <h3 className="mb-2 text-sm font-semibold">Aktivitas</h3>
            <table className="w-full text-left text-sm">
              <thead className="text-xs text-slate-500"><tr><th className="py-1 pr-2">Waktu</th><th className="py-1 pr-2">Aktivitas</th><th className="py-1">Status</th></tr></thead>
              <tbody>
                {d.aktivitas.map((a) => (
                  <tr key={a.id} className="border-t align-top">
                    <td className="whitespace-nowrap py-2 pr-2 text-xs">{a.jam_mulai} s.d. {a.jam_selesai}</td>
                    <td className="py-2 pr-2">{a.deskripsi}{a.task_judul && <div className="text-xs text-slate-500">Tugas terkait: {a.task_judul}</div>}</td>
                    <td className="py-2 text-xs">{STATUS_AKTIVITAS[a.status_aktivitas] ?? a.status_aktivitas}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="grid gap-3 text-sm sm:grid-cols-2">
            <div><h3 className="mb-1 text-sm font-semibold">Kendala</h3><p className="text-slate-600">{d.kendala || '-'}</p></div>
            <div><h3 className="mb-1 text-sm font-semibold">Rencana besok</h3><p className="text-slate-600">{d.rencana_besok || '-'}</p></div>
          </div>
          <div>
            <h3 className="mb-1 text-sm font-semibold">Lampiran bukti kerja</h3>
            {d.lampiran.length === 0 && <p className="text-sm text-slate-500">Tidak ada lampiran.</p>}
            {d.lampiran.map((l) => (
              <div key={l.id} className="flex items-center justify-between border-t py-1.5 text-sm">
                <span>{l.nama_file} <span className="text-xs text-slate-400">({Math.round(l.ukuran / 1024)} KB)</span></span>
                <button className="text-xs text-brand hover:underline" onClick={() => download(`/api/wfh/${d.id}/attachments/${l.id}`, l.nama_file).catch((e) => setErr(errorMessage(e)))}>Unduh</button>
              </div>
            ))}
          </div>
          <div className="grid gap-4 border-t pt-4" style={{ gridTemplateColumns: `repeat(${alur.length + 1}, minmax(0, 1fr))` }}>
            <Kolom
              judul="Dibuat oleh"
              nama={d.nama}
              info={d.dikirim_at ? waktu(d.dikirim_at) : 'Belum dikirim'}
              ttd={!d.dikirim_at ? 'menunggu' : milik ? 'gambar' : 'tertanda'}
            />
            {alur.map((a, i) => (
              <Kolom
                key={a.id}
                judul={i === alur.length - 1 ? 'Disetujui oleh' : 'Diperiksa oleh'}
                nama={a.approver_nama}
                jabatan={a.jabatan_approver}
                info={a.status === 'menunggu' ? 'Menunggu' : waktu(a.tanggal_aksi)}
                ttd={a.status !== 'disetujui' ? 'menunggu' : a.approver_id === me?.id ? 'gambar' : 'tertanda'}
              />
            ))}
          </div>
        </Card>

        <div className="space-y-4">
          <Card>
            <h3 className="mb-3 font-semibold">Status persetujuan</h3>
            <ol className="space-y-3 text-sm">
              <li>
                <div className="flex items-center justify-between"><span className="font-medium">Diajukan</span><Badge tone={d.dikirim_at ? 'selesai' : 'draft'}>{d.dikirim_at ? 'Terkirim' : 'Draft'}</Badge></div>
                <div className="text-xs text-slate-500">{d.nama}{d.dikirim_at ? `, ${waktu(d.dikirim_at)}` : ''}</div>
              </li>
              {alur.map((a) => (
                <li key={a.id}>
                  <div className="flex items-center justify-between">
                    <span className="font-medium">{a.jabatan_approver ?? `Persetujuan ${a.urutan}`}</span>
                    <Badge tone={a.status === 'menunggu' ? 'menunggu_persetujuan' : a.status}>{AKSI_LABEL[a.status] ?? a.status}</Badge>
                  </div>
                  <div className="text-xs text-slate-500">{a.approver_nama}{a.tanggal_aksi ? `, ${waktu(a.tanggal_aksi)}` : ''}</div>
                  {a.catatan && <div className="mt-1 rounded bg-slate-50 px-2 py-1 text-xs text-slate-600">“{a.catatan}”</div>}
                </li>
              ))}
              {alur.length === 0 && <li className="text-xs text-slate-500">Alur persetujuan dibuat saat laporan dikirim.</li>}
            </ol>
          </Card>

          {giliran && (
            <Card className="space-y-3">
              <h3 className="font-semibold">Persetujuan kamu</h3>
              <p className="text-xs text-slate-500">Tanda tangan dari Profil langsung tercantum di kolom {alur[alur.length - 1]?.id === giliran.id ? 'Disetujui oleh' : 'Diperiksa oleh'}.</p>
              <Textarea rows={3} placeholder="Catatan, wajib kalau minta revisi" value={catatan} onChange={(e) => setCatatan(e.target.value)} />
              <div className="flex gap-2">
                <Button variant="ghost" className="flex-1" disabled={aksi.isPending} onClick={() => aksi.mutate('perlu_revisi')}>Minta Revisi</Button>
                <Button className="flex-1" disabled={aksi.isPending} onClick={() => aksi.mutate('disetujui')}>Setujui</Button>
              </div>
            </Card>
          )}

          {bolehUbah && (
            <Card className="space-y-2">
              <h3 className="font-semibold">Laporan kamu</h3>
              <Link to={`/wfh/${d.id}/edit`} className="block rounded-lg bg-brand px-3 py-2 text-center text-sm font-medium text-white hover:bg-brand-dark">
                {d.status === 'perlu_revisi' ? 'Revisi dan kirim ulang' : 'Edit dan kirim'}
              </Link>
              <Button variant="danger" className="w-full" disabled={hapus.isPending} onClick={() => confirm('Hapus laporan ini?') && hapus.mutate()}>Hapus laporan</Button>
            </Card>
          )}
        </div>
      </div>
    </div>
  )
}