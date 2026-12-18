import { useNavigate, useParams } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { errorMessage, get } from '@/lib/api'
import { useAuth } from '@/auth/AuthContext'
import { Badge, Button, ErrorBox, HeaderIconButton, PageHeader, Spinner, Stat } from '@/components/ui'
import { Icon } from '@/components/icons'
import type { IconName } from '@/components/icons'
import { selisihHari, tgl, tglJam, tglPanjang } from '@/lib/format'
import { JENIS_LABEL, PRIORITAS_LABEL, ketepatanTeks } from '@/lib/tugas'
import type { Riwayat, TugasDetail } from '@/lib/tugas'

function Panel({ judul, children, className = '' }: { judul: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={`rounded-2xl bg-slate-100/70 p-5 ${className}`}>
      <h2 className="mb-3 text-[15px] font-semibold text-slate-800">{judul}</h2>
      <div className="rounded-xl bg-white p-4 shadow-sm ring-1 ring-slate-200/70">{children}</div>
    </section>
  )
}

function Baris({ k, children }: { k: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[110px_1fr] gap-3 py-1.5 text-[13px]">
      <span className="text-slate-500">{k}</span>
      <span className="min-w-0 text-slate-800">{children}</span>
    </div>
  )
}

function InfoBaris({ k, v }: { k: string; v: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 py-2 text-[13px]">
      <span className="text-slate-500">{k}</span>
      <span className="font-semibold text-slate-800">{v}</span>
    </div>
  )
}

function entri(r: Riwayat): { ikon: IconName; judul: string; hijau?: boolean } {
  if (!r.status_lama) return { ikon: 'plusCircle', judul: 'Tugas dibuat' }
  if (r.status_lama === r.status_baru) return { ikon: 'edit', judul: 'Catatan update' }
  if (r.status_baru === 'selesai') return { ikon: 'checkCircle', judul: 'Ditandai selesai', hijau: true }
  if (r.status_baru === 'dikerjakan') return { ikon: 'play', judul: 'Mulai dikerjakan' }
  if (r.status_baru === 'belum_mulai') return { ikon: 'refresh', judul: 'Dikembalikan ke belum mulai' }
  return { ikon: 'edit', judul: 'Catatan update' }
}

export default function TugasSelesaiDetail() {
  const { id } = useParams()
  const nav = useNavigate()
  const qc = useQueryClient()
  const { me } = useAuth()
  const q = useQuery({ queryKey: ['tugas-detail', Number(id)], queryFn: () => get<TugasDetail>(`/api/tugas/${id}`) })
  const t = q.data
  const kembali = (
    <Button variant="light" onClick={() => nav('/tugas-selesai')}>
      <Icon name="arrowLeft" size={16} /> Kembali ke daftar
    </Button>
  )

  if (q.isLoading) return <Spinner />
  if (q.isError || !t) {
    return (
      <div className="space-y-4">
        <PageHeader title="Tugas Selesai" actions={kembali} />
        <ErrorBox msg={q.isError ? errorMessage(q.error) : 'Tugas tidak ditemukan'} />
      </div>
    )
  }

  const riwayat = t.riwayat ?? []
  const waktuSelesai = [...riwayat].reverse().find((r) => r.status_baru === 'selesai')?.waktu
  const waktuMulai = riwayat.find((r) => r.status_baru === 'dikerjakan')?.waktu
  const mulai = (waktuMulai ?? t.tanggal_mulai ?? riwayat[0]?.waktu)?.slice(0, 10)
  const hari = mulai && t.tanggal_selesai ? Math.max(1, selisihHari(mulai, t.tanggal_selesai) + 1) : null
  const k = ketepatanTeks(t.ketepatan)
  const dikerjakan = t.penerima.map((p) => p.name).join(', ')
  const pemberi = t.diberikan_oleh_saya ? 'kamu sendiri' : t.diberikan_oleh_nama

  const infoKetepatan =
    t.ketepatan?.label === 'telat'
      ? { k: 'Telat', v: `${t.ketepatan.hari} hari` }
      : t.ketepatan?.label === 'lebih_cepat'
        ? { k: 'Lebih cepat', v: `${t.ketepatan.hari} hari` }
        : { k: 'Ketepatan', v: 'Tepat waktu' }

  return (
    <div className="space-y-5">
      <PageHeader
        title={t.judul}
        subtitle={
          <>
            Diberikan {pemberi}, selesai {tgl(t.tanggal_selesai)} <span className="mx-1.5 opacity-60">•</span> {tglPanjang()}
          </>
        }
        actions={
          <>
            <HeaderIconButton icon="refresh" label="Segarkan" onClick={() => qc.invalidateQueries({ queryKey: ['tugas-detail'] })} spinning={q.isFetching} />
            {kembali}
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat icon="checkCircle" label="Ketepatan" value={<span className="text-xl">{k?.text ?? '–'}</span>} />
        <Stat icon="clock" label="Waktu pengerjaan" value={<span className="text-xl">{hari ? `${hari} hari` : '–'}</span>} />
        <Stat icon="calendarCheck" label="Selesai" value={<span className="text-xl">{tgl(t.tanggal_selesai)}</span>} />
        <Stat icon="calendar" label="Deadline" value={<span className="text-xl">{tgl(t.deadline)}</span>} />
      </div>

      <div className="grid items-start gap-5 lg:grid-cols-[1fr_340px]">
        <div className="space-y-5">
          <Panel judul="Ringkasan tugas">
            <div className="text-sm font-semibold text-slate-800">{t.judul}</div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              <Badge tone={t.jenis_tugas} dot>{JENIS_LABEL[t.jenis_tugas] ?? t.jenis_tugas}</Badge>
              <Badge tone={t.prioritas} dot>Prioritas {(PRIORITAS_LABEL[t.prioritas] ?? t.prioritas).toLowerCase()}</Badge>
              {k && <Badge tone={k.tone} dot>{k.text}</Badge>}
            </div>
            {t.deskripsi && <p className="mt-3 whitespace-pre-line text-[13px] text-slate-600">{t.deskripsi}</p>}
            <div className="mt-3 divide-y divide-slate-100 border-t border-slate-100 pt-2">
              <Baris k="Proyek">{t.proyek_nama ?? '—'}</Baris>
              <Baris k="Mulai">{tgl(t.tanggal_mulai ?? mulai)}</Baris>
              <Baris k="Deadline">{tgl(t.deadline)}</Baris>
              <Baris k="Selesai">{waktuSelesai ? tglJam(waktuSelesai) : tgl(t.tanggal_selesai)}</Baris>
              <Baris k="Diberikan oleh">{t.diberikan_oleh_saya ? `${me?.name ?? 'Kamu'} (saya sendiri)` : t.diberikan_oleh_nama}</Baris>
              <Baris k="Dikerjakan oleh">{dikerjakan || '—'}</Baris>
            </div>
          </Panel>

          <Panel judul="Riwayat update">
            {riwayat.length === 0 ? (
              <div className="py-6 text-center text-sm text-slate-500">Belum ada riwayat.</div>
            ) : (
              <ol className="divide-y divide-slate-100">
                {[...riwayat].reverse().map((r, i) => {
                  const e = entri(r)
                  return (
                    <li key={i} className="flex gap-3 py-3">
                      <Icon name={e.ikon} size={18} className={`mt-0.5 ${e.hijau ? 'text-brand' : 'text-slate-500'}`} />
                      <div className="min-w-0">
                        <div className="text-[13px] font-semibold text-slate-800">{e.judul}</div>
                        <div className="text-xs text-slate-500">{[r.diubah_oleh, tglJam(r.waktu)].filter(Boolean).join(', ')}</div>
                        {r.catatan && <p className="mt-1 whitespace-pre-line text-[13px] text-slate-600">{r.catatan}</p>}
                      </div>
                    </li>
                  )
                })}
              </ol>
            )}
          </Panel>
        </div>

        <div className="space-y-5">
          <Panel judul="Info">
            <div className="divide-y divide-slate-100">
              <InfoBaris k="Jenis" v={JENIS_LABEL[t.jenis_tugas] ?? t.jenis_tugas} />
              <InfoBaris k="Prioritas" v={PRIORITAS_LABEL[t.prioritas] ?? t.prioritas} />
              <InfoBaris k={infoKetepatan.k} v={infoKetepatan.v} />
              {hari != null && <InfoBaris k="Waktu pengerjaan" v={`${hari} hari`} />}
            </div>
          </Panel>

          <Panel judul="Lampiran hasil">
            <div className="flex flex-col items-center px-2 py-6 text-center">
              <span className="mb-2 inline-flex h-10 w-10 items-center justify-center rounded-full bg-slate-100 text-slate-400">
                <Icon name="paperclip" size={18} />
              </span>
              <div className="text-[13px] font-medium text-slate-700">Belum ada lampiran</div>
              <div className="mt-0.5 text-xs text-slate-500">Bukti hasil pekerjaan akan tampil di sini.</div>
            </div>
          </Panel>
        </div>
      </div>
    </div>
  )
}