import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { errorMessage, get, send, upload } from '@/lib/api'
import { tgl } from '@/lib/format'
import { useBlobUrl } from './useBlobUrl'
import { Button, ErrorBox } from './ui'

interface Info {
  ada: boolean
  nama_file?: string
  ukuran?: number
  diunggah_pada?: string
  lebar?: number
  tinggi?: number
}

export default function SignatureCard() {
  const qc = useQueryClient()
  const [err, setErr] = useState('')
  const info = useQuery({ queryKey: ['tanda-tangan'], queryFn: () => get<Info>('/api/me/tanda-tangan') })
  const ada = !!info.data?.ada
  const img = useBlobUrl(ada ? '/api/me/tanda-tangan/file' : null, info.dataUpdatedAt)

  const refresh = () => qc.invalidateQueries({ queryKey: ['tanda-tangan'] })
  const up = useMutation({
    mutationFn: (f: File) => upload('/api/me/tanda-tangan', 'file', f, 'put'),
    onSuccess: () => { setErr(''); refresh() },
    onError: (e) => setErr(errorMessage(e)),
  })
  const del = useMutation({
    mutationFn: () => send('delete', '/api/me/tanda-tangan'),
    onSuccess: () => { setErr(''); refresh() },
    onError: (e) => setErr(errorMessage(e)),
  })

  const pilih = (f?: File) => {
    if (!f) return
    if (f.type !== 'image/png') return setErr('Tanda tangan harus berupa file PNG')
    if (f.size > 1 << 20) return setErr('Ukuran file maksimal 1 MB')
    setErr('')
    up.mutate(f)
  }

  return (
    <section className="space-y-3">
      <h3 className="font-semibold">Tanda tangan digital</h3>
      {err && <ErrorBox msg={err} />}
      <div className="flex flex-wrap items-center gap-4">
        <div className="flex h-24 w-60 items-center justify-center rounded-lg border border-slate-200">
          {ada && img ? <img src={img} alt="Tanda tangan" className="max-h-20 max-w-full" /> : <span className="text-sm text-slate-400">{info.isLoading ? 'Memuat…' : 'Belum ada'}</span>}
        </div>
        <div className="space-y-1 text-[13px] text-slate-600">
          {ada && <p className="font-medium text-slate-800">{info.data?.nama_file}</p>}
          {ada && <p>{Math.ceil((info.data?.ukuran ?? 0) / 1024)} KB, diunggah {tgl(info.data?.diunggah_pada)}</p>}
          <p>PNG latar transparan, maksimal 1 MB, lebar minimal 400 px</p>
          <div className="flex gap-2 pt-1">
            <label className="cursor-pointer rounded-lg border border-slate-200 px-4 py-2 font-medium hover:bg-slate-50">
              {up.isPending ? 'Mengunggah…' : ada ? 'Ganti tanda tangan' : 'Unggah tanda tangan'}
              <input type="file" accept="image/png" className="sr-only" onChange={(e) => { pilih(e.target.files?.[0]); e.target.value = '' }} />
            </label>
            {ada && <Button type="button" variant="ghost" className="!border-0 !text-red-600" disabled={del.isPending} onClick={() => confirm('Hapus tanda tangan?') && del.mutate()}>Hapus</Button>}
          </div>
        </div>
      </div>
    </section>
  )
}