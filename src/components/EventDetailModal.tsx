import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { errorMessage, send } from '@/lib/api'
import { useOptions } from '@/api/options'
import { Button, Modal, Notice } from '@/components/ui'
import { jam, label, tgl } from '@/lib/format'
import type { EventItem, JenisEvent } from '@/lib/jadwal'

function Baris({ k, children }: { k: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[120px_1fr] gap-4 border-b border-slate-100 py-2.5 text-[13px] last:border-0">
      <span className="text-slate-500">{k}</span>
      <span className="min-w-0 text-slate-800">{children}</span>
    </div>
  )
}

/** Detail event: ringkasan, lalu Edit event / Buat MoM (bila jenis event wajib MoM). */
export default function EventDetailModal({ ev, onClose, canEdit }: { ev: EventItem; onClose: () => void; canEdit: boolean }) {
  const qc = useQueryClient()
  const nav = useNavigate()
  const jenis = useOptions<JenisEvent>('jenis-event')
  const wajibMom = jenis.data?.find((j) => j.id === ev.jenis_event_id)?.wajib_mom ?? false

  const ubah = useMutation({
    mutationFn: (status: string) => send('put', `/api/events/${ev.id}/status`, { status }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['events'] })
      onClose()
    },
    onError: (e) => alert(errorMessage(e)),
  })

  const peserta = (ev.participants ?? []).map((p) => p.name)
  const tampil = peserta.slice(0, 4)
  const sisa = peserta.length - tampil.length
  const waktu = ev.jam_mulai ? `${jam(ev.jam_mulai)} s.d. ${jam(ev.jam_selesai)}`.replace(':', '.').replace(/:/g, '.') : 'Seharian'
  const tempat = [ev.nama_lokasi, ev.link_online ? 'Online' : null].filter(Boolean).join(' · ') || label(ev.mode_pelaksanaan)

  return (
    <Modal
      title={ev.judul}
      subtitle={`${new Date(ev.tanggal.slice(0, 10) + 'T00:00').toLocaleDateString('id-ID', { weekday: 'long' })}, ${tgl(ev.tanggal)}, ${waktu}`}
      onClose={onClose}
      footer={
        <>
          {canEdit && ev.status === 'dijadwalkan' && (
            <div className="mr-auto flex items-center gap-3 text-[13px]">
              <button className="font-medium text-brand hover:underline" disabled={ubah.isPending} onClick={() => ubah.mutate('selesai')}>Tandai selesai</button>
              <button className="text-slate-500 hover:underline" disabled={ubah.isPending} onClick={() => ubah.mutate('dijadwal_ulang')}>Jadwal ulang</button>
              <button className="text-red-600 hover:underline" disabled={ubah.isPending} onClick={() => confirm('Batalkan event ini?') && ubah.mutate('dibatalkan')}>Batalkan</button>
            </div>
          )}
          {canEdit && <Button variant="ghost" onClick={() => nav(`/penjadwalan/${ev.id}/ubah`)}>Edit event</Button>}
          {wajibMom && <Button onClick={() => nav(`/mom/baru?event_id=${ev.id}`)}>Buat MoM</Button>}
          {!canEdit && !wajibMom && <Button variant="ghost" onClick={onClose}>Tutup</Button>}
        </>
      }
    >
      <div>
        <Baris k="Jenis event">{ev.nama_jenis}{ev.status !== 'dijadwalkan' && <span className="ml-2 text-xs text-slate-500">({label(ev.status)})</span>}</Baris>
        <Baris k="Lokasi">
          {tempat}
          {ev.link_online && <> · <a className="text-brand underline" href={ev.link_online} target="_blank" rel="noreferrer">Buka link</a></>}
        </Baris>
        <Baris k="Penyelenggara">{ev.penyelenggara_nama}</Baris>
        <Baris k="Peserta">
          {peserta.length === 0 ? '—' : `${tampil.join(', ')}${sisa > 0 ? `, dan ${sisa} lainnya` : ''}`}
          {ev.jumlah_bentrok > 0 && <span className="ml-2 text-xs text-red-600">{ev.jumlah_bentrok} bentrok</span>}
        </Baris>
        <Baris k="Pengingat">{ev.pengingat_menit != null ? `${ev.pengingat_menit} menit sebelumnya` : 'Tanpa pengingat'}</Baris>
        {ev.aturan_ulang !== 'tidak_berulang' && <Baris k="Pengulangan">{label(ev.aturan_ulang)}</Baris>}
        {ev.deskripsi && <Baris k="Agenda"><span className="whitespace-pre-line">{ev.deskripsi}</span></Baris>}
      </div>
      {wajibMom && (
        <div className="mt-4">
          <Notice tone="info">Jenis event ini wajib MoM. Notulis bisa membuat MoM setelah rapat selesai.</Notice>
        </div>
      )}
    </Modal>
  )
}