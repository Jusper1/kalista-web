import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { download, errorMessage, get, send } from '@/lib/api'
import { useAuth } from '@/auth/AuthContext'
import { useBlobUrl } from '@/components/useBlobUrl'
import { Button, ErrorBox, HeaderIconButton, PageHeader, Spinner, Textarea } from '@/components/ui'
import { Icon } from '@/components/icons'
import type { IconName } from '@/components/icons'
import { KOP } from '@/lib/sph'
import { STATUS_AKTIVITAS, jamKerja, peranSingkat } from '@/lib/wfh'
import type { Persetujuan, WfhRow } from '@/lib/wfh'
import { tgl, tglPanjang } from '@/lib/format'

interface Detail extends WfhRow {
  kendala: string | null
  rencana_besok: string | null
  aktivitas: { id: number; task_judul: string | null; jam_mulai: string; jam_selesai: string; deskripsi: string; status_aktivitas: string }[]
  lampiran: { id: number; nama_file: string; ukuran: number }[]
}

const waktu = (s: string | null) => (s ? `${tgl(s.slice(0, 10))}, ${s.slice(11, 16).replace(':', '.')}` : '')
const hariPanjang = (s: string) => new Date(`${s.slice(0, 10)}T00:00`).toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
const nomor = (d: Detail) => `WFH-${d.tanggal.slice(2, 4)}${d.tanggal.slice(5, 7)}-${String(d.id).padStart(4, '0')}`

function Ttd({ judul, nama, jabatan, info, mode, gambar, merah }: { judul: string; nama: string; jabatan?: string | null; info: string; mode: 'gambar' | 'tertanda' | 'menunggu'; gambar?: string | null; merah?: boolean }) {
  return (
    <div className="min-w-0 text-[12px]">
      <div className="mb-1.5 text-slate-500">{judul}</div>
      <div className={`flex h-20 items-center justify-center rounded-lg ${mode === 'menunggu' ? 'border border-dashed border-slate-300 text-slate-400' : 'border border-slate-200'}`}>
        {mode === 'gambar' && gambar ? <img src={gambar} alt={`Tanda tangan ${nama}`} className="max-h-16 max-w-[90%]" /> : mode === 'menunggu' ? 'Menunggu tanda tangan' : <span className="inline-flex items-center gap-1 text-brand"><Icon name="checkCircle" size={15} /> Tertanda</span>}
      </div>
      <div className="mt-2 font-semibold text-slate-900">{nama}</div>
      {jabatan && <div className="text-slate-500">{jabatan}</div>}
      <div className={merah ? 'text-amber-600' : 'text-slate-500'}>{info}</div>
    </div>
  )
}

export default function WfhDetail() {
  const { id } = useParams()
  const nav = useNavigate()
  const qc = useQueryClient()
  const { me } = useAuth()
  const [sp] = useSearchParams()
  const [catatan, setCatatan] = useState('')
  const [err, setErr] = useState('')

  const q = useQuery({ queryKey: ['wfh', id], queryFn: () => get<Detail>(`/api/wfh/${id}`) })
  const ttdSaya = useQuery({ queryKey: ['tanda-tangan'], queryFn: () => get<{ ada: boolean }>('/api/me/tanda-tangan') })
  const gambarSaya = useBlobUrl(ttdSaya.data?.ada ? '/api/me/tanda-tangan/file' : null)
  const refresh = () => qc.invalidateQueries({ queryKey: ['wfh'] })
  const aksi = useMutation({
    mutationFn: (a: 'disetujui' | 'perlu_revisi') => send('post', `/api/wfh/${id}/approve`, { aksi: a, catatan: catatan.trim() || null }),
    onSuccess: () => {
      setErr('')
      setCatatan('')
      refresh()
    },
    onError: (e) => setErr(errorMessage(e)),
  })
  const hapus = useMutation({ mutationFn: () => send('delete', `/api/wfh/${id}`), onSuccess: () => nav('/wfh'), onError: (e) => setErr(errorMessage(e)) })

  const disetujui = q.data?.status === 'disetujui'
  const mintaCetak = sp.get('cetak') === '1'
  useEffect(() => {
    if (!mintaCetak || !disetujui) return
    const t = setTimeout(() => window.print(), 600)
    return () => clearTimeout(t)
  }, [mintaCetak, disetujui])

  if (q.isLoading) return <Spinner />
  if (q.isError || !q.data) return <ErrorBox msg={errorMessage(q.error)} />
  const d = q.data
  const alur: Persetujuan[] = d.persetujuan ?? []
  const milik = d.user_id === me?.id
  const bolehUbah = milik && (d.status === 'draft' || d.status === 'perlu_revisi')
  const giliran = alur.find((a) => a.approver_id === me?.id && a.status === 'menunggu' && alur.every((x) => x.urutan >= a.urutan || x.status === 'disetujui'))
  const menunggu = alur.find((a) => a.status === 'menunggu' && alur.every((x) => x.urutan >= a.urutan || x.status === 'disetujui'))
  const subtitle =
    d.status === 'disetujui' ? `Disetujui lengkap, laporan ${milik ? 'kamu' : d.nama}` :
    d.status === 'perlu_revisi' ? `${milik ? 'Laporan kamu' : d.nama} perlu direvisi` :
    d.status === 'draft' ? `Draft ${milik ? 'kamu' : d.nama}, belum dikirim` :
    `Diajukan ${d.nama}, menunggu persetujuan ${peranSingkat(menunggu?.jabatan_approver ?? null)}`

  const langkah = (a: Persetujuan): { icon: IconName; warna: string; judul: string } => {
    const peran = peranSingkat(a.jabatan_approver)
    if (a.status === 'disetujui') return { icon: 'checkCircle', warna: 'text-emerald-600', judul: `Disetujui ${peran}` }
    if (a.status === 'perlu_revisi') return { icon: 'xCircle', warna: 'text-red-500', judul: `Revisi diminta ${peran}` }
    return a.id === menunggu?.id ? { icon: 'clock', warna: 'text-amber-500', judul: `Menunggu ${peran}` } : { icon: 'circleDashed', warna: 'text-slate-300', judul: `Menunggu ${peran}` }
  }
  const kartu = 'rounded-2xl bg-slate-100/70 p-5'
  const dalam = 'rounded-xl bg-white shadow-sm ring-1 ring-slate-200/70'

  return (
    <div className="space-y-5">
      <PageHeader
        title={`Laporan WFH, ${hariPanjang(d.tanggal)}`}
        subtitle={<>{subtitle} <span className="mx-1.5 opacity-60">•</span> {tglPanjang()}</>}
        actions={
          <>
            <HeaderIconButton icon="refresh" label="Segarkan" spinning={q.isFetching} onClick={refresh} />
            <Button variant="light" onClick={() => nav('/wfh')}><Icon name="arrowLeft" size={16} /> Kembali</Button>
            <Button variant="light" disabled={!disetujui} title={disetujui ? 'Buka dialog cetak, pilih Simpan sebagai PDF' : 'Bisa diunduh setelah semua persetujuan selesai'} onClick={() => window.print()}>
              <Icon name="download" size={16} /> Unduh PDF
            </Button>
          </>
        }
      />
      {err && <ErrorBox msg={err} />}

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
        <section className={kartu}>
          <h2 className="mb-3 text-[15px] font-semibold text-slate-800">Pratinjau dokumen</h2>
          <div className="sph-print">
            <article className="sph-page rounded-xl bg-white p-8 text-[13px] text-slate-700 shadow-sm ring-1 ring-slate-200/70">
              <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4">
                <div><div className="text-xs text-slate-500">PT {KOP.perusahaan}</div><div className="text-lg font-semibold text-slate-900">Laporan Work From Home</div></div>
                <div className="text-right text-xs"><div className="font-semibold text-slate-800">No. {nomor(d)}</div><div className="text-slate-500">{hariPanjang(d.tanggal)}</div></div>
              </div>
              <dl className="grid gap-4 border-b border-slate-200 py-4 sm:grid-cols-4">
                {([['Nama', d.nama], ['Jabatan', milik ? (me?.jabatan ?? '—') : '—'], ['Jam kerja', `${d.jam_mulai} s.d. ${d.jam_selesai}, ${jamKerja(d.jam_mulai, d.jam_selesai)}`], ['Lokasi kerja', d.lokasi_kerja ?? '—']] as const).map(([k, v]) => (
                  <div key={k}><dt className="text-xs text-slate-500">{k}</dt><dd className="font-semibold text-slate-900">{v}</dd></div>
                ))}
              </dl>

              <h3 className="mb-2 mt-4 text-[13px] font-semibold text-slate-900">Aktivitas</h3>
              <table className="w-full text-left text-[12px]">
                <thead><tr className="bg-slate-50 text-slate-500"><th className="rounded-l-lg px-3 py-2 font-medium">Waktu</th><th className="px-3 py-2 font-medium">Aktivitas</th><th className="rounded-r-lg px-3 py-2 font-medium">Status</th></tr></thead>
                <tbody>
                  {d.aktivitas.map((a) => (
                    <tr key={a.id} className="border-b border-slate-100 align-top">
                      <td className="whitespace-nowrap px-3 py-2">{a.jam_mulai} s.d. {a.jam_selesai}</td>
                      <td className="px-3 py-2">{a.deskripsi}{a.task_judul && <div className="text-[11px] text-slate-500">Tugas terkait: {a.task_judul}</div>}</td>
                      <td className="px-3 py-2">{STATUS_AKTIVITAS[a.status_aktivitas] ?? a.status_aktivitas}</td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <div className="mt-4 grid gap-4 sm:grid-cols-2 text-[12px]">
                <div><div className="text-slate-500">Kendala</div><p className="font-medium text-slate-800">{d.kendala || '—'}</p></div>
                <div><div className="text-slate-500">Rencana besok</div><p className="font-medium text-slate-800">{d.rencana_besok || '—'}</p></div>
              </div>

              <div className="mt-6 grid gap-4" style={{ gridTemplateColumns: `repeat(${alur.length + 1}, minmax(0, 1fr))` }}>
                <Ttd judul="Dibuat oleh" nama={d.nama} jabatan={milik ? me?.jabatan : null} info={d.dikirim_at ? waktu(d.dikirim_at) : 'Belum dikirim'} mode={!d.dikirim_at ? 'menunggu' : milik ? 'gambar' : 'tertanda'} gambar={gambarSaya} />
                {alur.map((a, i) => (
                  <Ttd
                    key={a.id}
                    judul={i === alur.length - 1 ? 'Disetujui oleh' : 'Diperiksa oleh'}
                    nama={a.approver_nama}
                    jabatan={a.jabatan_approver}
                    info={a.status === 'menunggu' ? 'Menunggu' : waktu(a.tanggal_aksi)}
                    merah={a.status === 'menunggu'}
                    mode={a.status !== 'disetujui' ? 'menunggu' : a.approver_id === me?.id ? 'gambar' : 'tertanda'}
                    gambar={gambarSaya}
                  />
                ))}
              </div>
            </article>
          </div>
        </section>

        <div className="space-y-5">
          <section className={kartu}>
            <h2 className="mb-3 text-[15px] font-semibold text-slate-800">Status persetujuan</h2>
            <ol className={`${dalam} space-y-4 p-4`}>
              <li className="flex items-start gap-3">
                <Icon name={d.dikirim_at ? 'checkCircle' : 'circleDashed'} size={18} className={`mt-0.5 ${d.dikirim_at ? 'text-emerald-600' : 'text-slate-300'}`} />
                <div><div className="text-[13px] font-semibold text-slate-800">{d.dikirim_at ? 'Diajukan' : 'Draft'}</div><div className="text-xs text-slate-500">{d.nama}{d.dikirim_at ? `, ${waktu(d.dikirim_at)}` : ', belum dikirim'}</div></div>
              </li>
              {alur.map((a) => {
                const l = langkah(a)
                return (
                  <li key={a.id} className="flex items-start gap-3">
                    <Icon name={l.icon} size={18} className={`mt-0.5 ${l.warna}`} />
                    <div className="min-w-0">
                      <div className="text-[13px] font-semibold text-slate-800">{l.judul}</div>
                      <div className="text-xs text-slate-500">{a.approver_nama}{a.tanggal_aksi ? `, ${waktu(a.tanggal_aksi)}` : ''}</div>
                      {a.catatan && <div className="mt-1 rounded bg-slate-50 px-2 py-1 text-xs text-slate-600">“{a.catatan}”</div>}
                    </div>
                  </li>
                )
              })}
              {alur.length === 0 && <li className="text-xs text-slate-500">Alur persetujuan dibuat saat laporan dikirim.</li>}
            </ol>
          </section>

          {giliran && (
            <section className={kartu}>
              <h2 className="mb-3 text-[15px] font-semibold text-slate-800">Persetujuan kamu</h2>
              <div className={`${dalam} space-y-3 p-4`}>
                <p className="text-xs text-slate-500">Kamu menyetujui sebagai {peranSingkat(giliran.jabatan_approver)}. Tanda tangan dari Profil langsung tercantum di kolom {alur[alur.length - 1]?.id === giliran.id ? 'Disetujui oleh' : 'Diperiksa oleh'}.</p>
                <div className="flex h-20 items-center justify-center rounded-lg border border-slate-200">
                  {gambarSaya ? <img src={gambarSaya} alt="Tanda tangan kamu" className="max-h-16" /> : <span className="px-3 text-center text-xs text-amber-700">Belum ada tanda tangan. <Link to="/profil" className="font-medium underline">Upload di Profil</Link></span>}
                </div>
                <Textarea rows={3} placeholder="Catatan, wajib kalau minta revisi" value={catatan} onChange={(e) => setCatatan(e.target.value)} />
                <div className="grid grid-cols-2 gap-2">
                  <Button variant="ghost" disabled={aksi.isPending} onClick={() => aksi.mutate('perlu_revisi')}>Minta Revisi</Button>
                  <Button disabled={aksi.isPending} onClick={() => aksi.mutate('disetujui')}>Setujui</Button>
                </div>
              </div>
            </section>
          )}

          <section className={kartu}>
            <h2 className="mb-3 text-[15px] font-semibold text-slate-800">Lampiran bukti kerja</h2>
            <div className={`${dalam} p-3`}>
              {d.lampiran.length === 0 && <p className="py-4 text-center text-[13px] text-slate-500">Tidak ada lampiran.</p>}
              <ul className="space-y-2">
                {d.lampiran.map((l) => (
                  <li key={l.id} className="flex items-center gap-3 rounded-lg border border-slate-200 px-3 py-2">
                    <Icon name="fileText" size={16} className="text-brand" />
                    <div className="min-w-0 flex-1"><div className="truncate text-[13px] font-semibold text-slate-800">{l.nama_file}</div><div className="text-xs text-slate-500">{Math.max(1, Math.round(l.ukuran / 1024))} KB</div></div>
                    <button className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-brand" aria-label={`Unduh ${l.nama_file}`} onClick={() => download(`/api/wfh/${d.id}/attachments/${l.id}`, l.nama_file).catch((e) => setErr(errorMessage(e)))}><Icon name="download" size={16} /></button>
                  </li>
                ))}
              </ul>
            </div>
          </section>

          {bolehUbah && (
            <section className={kartu}>
              <h2 className="mb-3 text-[15px] font-semibold text-slate-800">Laporan kamu</h2>
              <div className={`${dalam} space-y-2 p-4`}>
                <Link to={`/wfh/${d.id}/edit`} className="block rounded-lg bg-brand px-3 py-2.5 text-center text-sm font-medium text-white hover:bg-brand-dark">{d.status === 'perlu_revisi' ? 'Revisi dan kirim ulang' : 'Edit dan kirim'}</Link>
                <Button variant="danger" className="w-full" disabled={hapus.isPending} onClick={() => confirm('Hapus laporan ini?') && hapus.mutate()}>Hapus laporan</Button>
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  )
}