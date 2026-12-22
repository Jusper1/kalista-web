import { useRef, useState } from 'react'
import { Icon } from './icons'

import { MATERI_EXT, MATERI_MAX } from '@/lib/project'

export default function FileDrop({ onFiles, hint, accept = MATERI_EXT, multiple = true, maxBytes = MATERI_MAX, linkLabel }: { onFiles: (f: File[]) => void; hint: string; accept?: string[]; multiple?: boolean; maxBytes?: number; /** bila diisi, teks utama berbentuk "Tarik file ke sini atau <link>" */ linkLabel?: string }) {
  const input = useRef<HTMLInputElement>(null)
  const [over, setOver] = useState(false)
  const [err, setErr] = useState('')

  const tambah = (list: FileList | null) => {
    const files = Array.from(list ?? [])
    const bad = files.find((f) => !accept.includes(f.name.slice(f.name.lastIndexOf('.')).toLowerCase()))
    const big = files.find((f) => f.size > maxBytes)
    if (bad) return setErr(`“${bad.name}” tidak didukung. Gunakan ${accept.join(', ')}.`)
    if (big) return setErr(`“${big.name}” melebihi ${Math.round(maxBytes / 1048576)} MB.`)
    setErr('')
    if (files.length) onFiles(files)
  }

  return (
    <div>
      <button
        type="button"
        onClick={() => input.current?.click()}
        onDragOver={(e) => { e.preventDefault(); setOver(true) }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => { e.preventDefault(); setOver(false); tambah(e.dataTransfer.files) }}
        className={`flex w-full flex-col items-center rounded-xl border-2 border-dashed px-4 py-8 text-center transition ${over ? 'border-brand bg-[#d6efec]/60' : 'border-brand/40 bg-[#e8f6f5]/60 hover:bg-[#e8f6f5]'}`}
      >
        <span className="mb-3 inline-flex h-10 w-10 items-center justify-center rounded-full bg-[#d6efec] text-brand"><Icon name="upload" size={18} /></span>
        <span className="text-[13px] font-medium text-slate-700">{linkLabel ? <>Tarik file ke sini atau <span className="text-brand">{linkLabel}</span></> : 'Tarik file ke sini atau klik untuk upload'}</span>
        <span className="mt-1 text-xs text-slate-500">{hint}</span>
      </button>
      <input ref={input} type="file" multiple={multiple} className="hidden" accept={accept.join(',')} onChange={(e) => { tambah(e.target.files); e.target.value = '' }} />
      {err && <p className="mt-2 text-xs text-red-600">{err}</p>}
    </div>
  )
}