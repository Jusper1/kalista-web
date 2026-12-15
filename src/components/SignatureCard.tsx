import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { errorMessage, get, send, upload } from '@/lib/api'
import { useBlobUrl } from './useBlobUrl'
import { Button, Card, ErrorBox } from './ui'

interface Info {
  ada: boolean
  nama_file?: string
  ukuran?: number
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
    <Card className="space-y-3">
      <div>
        <h3 className="font-semibold">Tanda Tangan</h3>
        <p className="text-xs text-slate-500">PNG, maks. 1 MB, latar transparan lebih rapi. Dipakai di dokumen laporan WFH.</p>
      </div>
      {err && <ErrorBox msg={err} />}
      <div className="flex h-28 items-center justify-center rounded-lg border border-dashed bg-slate-50">
        {ada && img ? <img src={img} alt="Tanda tangan" className="max-h-24 max-w-full" /> : <span className="text-sm text-slate-400">{info.isLoading ? 'Memuat…' : 'Belum ada tanda tangan'}</span>}
      </div>
      <div className="flex items-center gap-2">
        <label className="cursor-pointer rounded-lg bg-brand px-3 py-2 text-sm font-medium text-white hover:bg-brand-dark">
          {up.isPending ? 'Mengunggah…' : ada ? 'Ganti tanda tangan' : 'Unggah tanda tangan'}
          <input type="file" accept="image/png" className="hidden" onChange={(e) => { pilih(e.target.files?.[0]); e.target.value = '' }} />
        </label>
        {ada && <Button variant="ghost" disabled={del.isPending} onClick={() => confirm('Hapus tanda tangan?') && del.mutate()}>Hapus</Button>}
      </div>
    </Card>
  )
}