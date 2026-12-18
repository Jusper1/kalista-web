import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { errorMessage, send, upload } from '@/lib/api'
import { Button, ErrorBox, Modal } from '@/components/ui'
import { Icon } from '@/components/icons'
import FileDrop from '@/components/FileDrop'
import { ukuranFile } from '@/lib/project'
import type { ProyekDetail } from '@/lib/project'

/** Upload SPH bertanda tangan: file disimpan sebagai materi project, lalu project dimulai (status berjalan). */
export default function UploadSphModal({ proyek, nomorSurat, onClose }: { proyek: ProyekDetail; nomorSurat: string; onClose: () => void }) {
  const qc = useQueryClient()
  const [file, setFile] = useState<File | null>(null)
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const [terupload, setTerupload] = useState(false)

  const kirim = async () => {
    if (!file) return setErr('Pilih file SPH yang sudah ditandatangani')
    setErr('')
    setBusy(true)
    try {
      if (!terupload) {
        await upload(`/api/projects/${proyek.id}/materials`, 'file', file)
        setTerupload(true)
      }
      await send('put', `/api/projects/${proyek.id}`, {
        nama_proyek: proyek.nama_proyek,
        klien_unit: proyek.klien_unit,
        deskripsi: proyek.deskripsi,
        pic_id: proyek.pic_id,
        tanggal_mulai: proyek.tanggal_mulai?.slice(0, 10) ?? null,
        tanggal_selesai: proyek.tanggal_selesai?.slice(0, 10) ?? null,
        status: 'berjalan',
      })
      await Promise.all(['project', 'project-list'].map((k) => qc.invalidateQueries({ queryKey: [k] })))
      onClose()
    } catch (e) {
      setErr(errorMessage(e))
      setBusy(false)
    }
  }

  return (
    <Modal
      title="Upload SPH bertanda tangan"
      subtitle={[nomorSurat, proyek.nama_proyek].filter(Boolean).join(', ')}
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Batal</Button>
          <Button disabled={busy || !file} onClick={kirim}>{busy ? 'Mengunggah…' : terupload ? 'Coba mulai lagi' : 'Upload dan mulai project'}</Button>
        </>
      }
    >
      <div className="space-y-3">
        {err && <ErrorBox msg={terupload ? `${err}. File sudah terunggah; coba lagi untuk memulai project.` : err} />}
        <div className="text-[13px] font-medium text-slate-700">File SPH</div>
        <FileDrop accept={['.pdf']} multiple={false} hint="PDF hasil scan, maksimal 10 MB" onFiles={(f) => setFile(f[0] ?? null)} />
        {file && (
          <div className="flex items-center gap-3 rounded-lg border border-slate-200 px-3 py-2.5">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-md bg-[#d6efec] text-brand"><Icon name="fileText" size={16} /></span>
            <div className="min-w-0 flex-1">
              <div className="truncate text-[13px] font-semibold text-slate-800">{file.name}</div>
              <div className="text-xs text-slate-500">{ukuranFile(file.size)}, siap diunggah</div>
            </div>
            {!terupload && <button className="rounded p-1.5 text-slate-400 hover:bg-slate-100" aria-label="Batalkan file" onClick={() => setFile(null)}><Icon name="x" size={16} /></button>}
          </div>
        )}
      </div>
    </Modal>
  )
}