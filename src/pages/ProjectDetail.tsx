import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { download, errorMessage, get, send, upload } from '@/lib/api'
import { useAuth } from '@/auth/AuthContext'
import { Avatar, Badge, Button, ErrorBox, HeaderIconButton, PageHeader, Select, Spinner, Stat } from '@/components/ui'
import { Icon } from '@/components/icons'
import { PhaseModal } from '@/components/ProjectModals'
import type { PhaseData } from '@/components/ProjectModals'
import PhaseMatrix from '@/components/PhaseMatrix'
import ProjectTimeline from '@/components/ProjectTimeline'
import { iso, tgl, tglPanjang } from '@/lib/format'
import { STATUS_PHASE_LABEL, STATUS_PROYEK_LABEL, anggotaUnik, hariAntara, statusTampil, ukuranFile } from '@/lib/project'
import type { Phase, ProyekDetail } from '@/lib/project'

function Panel({ judul, aksi, children, className = '' }: { judul: string; aksi?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section className={`rounded-2xl bg-slate-100/70 p-5 ${className}`}>
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 className="text-[15px] font-semibold text-slate-800">{judul}</h2>
        {aksi}
      </div>
      <div className="rounded-xl bg-white shadow-sm ring-1 ring-slate-200/70">{children}</div>
    </section>
  )
}

function Baris({ k, children }: { k: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 py-2 text-[13px]">
      <span className="text-slate-500">{k}</span>
      <span className="min-w-0 text-right font-semibold text-slate-800">{children}</span>
    </div>
  )
}

export default function ProjectDetail() {
  const { id } = useParams()
  const nav = useNavigate()
  const { can } = useAuth()
  const qc = useQueryClient()
  const key = ['project', id]
  const [phaseForm, setPhaseForm] = useState<PhaseData | 'new' | null>(null)
  const [msg, setMsg] = useState('')
  const [hariIni] = useState(() => iso(new Date()))

  const q = useQuery({ queryKey: key, queryFn: () => get<ProyekDetail>(`/api/projects/${id}`) })
  const refresh = () => {
    qc.invalidateQueries({ queryKey: key })
    qc.invalidateQueries({ queryKey: ['project-list'] })
  }
  const fail = (e: unknown) => setMsg(errorMessage(e))

  const up = useMutation({ mutationFn: (f: File) => upload(`/api/projects/${id}/materials`, 'file', f), onSuccess: refresh, onError: fail })
  const delMat = useMutation({ mutationFn: (mid: number) => send('delete', `/api/projects/${id}/materials/${mid}`), onSuccess: refresh, onError: fail })
  const delPhase = useMutation({ mutationFn: (pid: number) => send('delete', `/api/projects/${id}/phases/${pid}`), onSuccess: refresh, onError: fail })
  const setStatusPhase = useMutation({
    mutationFn: ({ p, status }: { p: Phase; status: string }) =>
      send('put', `/api/projects/${id}/phases/${p.id}`, {
        urutan: p.urutan,
        nama_phase: p.nama_phase,
        tanggal_mulai: p.tanggal_mulai,
        tanggal_selesai: p.tanggal_selesai,
        status,
        anggota: (p.anggota ?? []).map((a) => ({ user_id: a.user_id, peran: a.peran })),
      }),
    onSuccess: refresh,
    onError: fail,
  })
  const setStatusProyek = useMutation({
    mutationFn: (status: string) => {
      const d = q.data!
      return send('put', `/api/projects/${id}`, {
        nama_proyek: d.nama_proyek, klien_unit: d.klien_unit, deskripsi: d.deskripsi, pic_id: d.pic_id,
        tanggal_mulai: d.tanggal_mulai?.slice(0, 10) ?? null, tanggal_selesai: d.tanggal_selesai?.slice(0, 10) ?? null, status,
      })
    },
    onSuccess: refresh,
    onError: fail,
  })

  if (q.isLoading) return <Spinner />
  if (q.isError || !q.data) return <ErrorBox msg={errorMessage(q.error)} />
  const d = q.data
  const phases = d.phases ?? []
  const canEdit = can('manajemen_project', 'ubah')
  const nextUrutan = Math.max(0, ...phases.map((p) => p.urutan)) + 1
  const berjalan = phases.filter((p) => p.status === 'berjalan').length
  const sisa = d.tanggal_selesai ? hariAntara(hariIni, d.tanggal_selesai) : null
  const st = statusTampil(d, hariIni)

  const aksiPhase = (p: Phase) => [
    ...(['belum_mulai', 'berjalan', 'selesai'] as const)
      .filter((s) => s !== p.status)
      .map((s) => ({ label: `Tandai ${STATUS_PHASE_LABEL[s].toLowerCase()}`, icon: (s === 'selesai' ? 'checkCircle' : s === 'berjalan' ? 'play' : 'refresh') as 'checkCircle', onClick: () => setStatusPhase.mutate({ p, status: s }) })),
    { label: 'Ubah phase', icon: 'edit' as const, onClick: () => setPhaseForm(p as unknown as PhaseData) },
    ...(can('manajemen_project', 'hapus') ? [{ label: 'Hapus phase', icon: 'trash' as const, danger: true, onClick: () => confirm(`Hapus phase ${p.urutan}?`) && delPhase.mutate(p.id) }] : []),
  ]

  return (
    <div className="space-y-5">
      <PageHeader
        title={d.nama_proyek}
        subtitle={<>{d.klien_unit ?? 'Tanpa klien'}{d.pic_nama ? `, PM ${d.pic_nama}` : ''} <span className="mx-1.5 opacity-60">•</span> {tglPanjang()}</>}
        actions={
          <>
            <HeaderIconButton icon="refresh" label="Segarkan" spinning={q.isFetching} onClick={refresh} />
            <Button variant="light" onClick={() => nav('/project')}><Icon name="arrowLeft" size={16} /> Daftar</Button>
            {canEdit && <Button variant="light" onClick={() => nav(`/project/${d.id}/ubah`)}><Icon name="edit" size={16} /> Edit project</Button>}
          </>
        }
      />
      {msg && <ErrorBox msg={msg} />}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat icon="pieChart" label="Progres" value={`${d.progres}%`} />
        <Stat icon="layers" label="Phase berjalan" value={`${berjalan} dari ${phases.length}`} />
        <Stat icon="users" label="Anggota" value={anggotaUnik(phases).size} />
        <Stat icon="calendar" label="Sisa waktu" value={sisa == null ? '—' : sisa >= 0 ? `${sisa} hari` : `Lewat ${-sisa} hari`} tone={sisa != null && sisa < 0 ? 'danger' : 'default'} />
      </div>

      <div className="grid items-start gap-5 lg:grid-cols-[1fr_340px]">
        <Panel judul="Timeline phase">
          <div className="p-4"><ProjectTimeline phases={phases} hariIni={hariIni} /></div>
        </Panel>

        <div className="space-y-5">
          <Panel judul="Info project">
            <div className="divide-y divide-slate-100 px-4 py-2">
              <Baris k="Project manager">{d.pic_nama ? <span className="inline-flex items-center gap-2"><Avatar nama={d.pic_nama} size="sm" warna />{d.pic_nama}</span> : '—'}</Baris>
              <Baris k="Klien">{d.klien_unit ?? '—'}</Baris>
              <Baris k="Mulai">{tgl(d.tanggal_mulai)}</Baris>
              <Baris k="Target selesai">{tgl(d.tanggal_selesai)}</Baris>
              <Baris k="Status">
                {canEdit ? (
                  <Select className="!w-auto !py-1 text-[13px]" value={d.status} disabled={setStatusProyek.isPending} onChange={(e) => setStatusProyek.mutate(e.target.value)} aria-label="Status project">
                    {Object.entries(STATUS_PROYEK_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                  </Select>
                ) : <Badge tone={st.tone} dot>{st.label}</Badge>}
              </Baris>
            </div>
            {d.deskripsi && <p className="whitespace-pre-line border-t border-slate-100 px-4 py-3 text-[13px] text-slate-600">{d.deskripsi}</p>}
          </Panel>

          <Panel
            judul="Materi project"
            aksi={can('manajemen_project', 'buat') && (
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-[13px] font-medium text-brand hover:bg-slate-50">
                <Icon name="upload" size={14} /> {up.isPending ? 'Mengunggah…' : 'Unggah'}
                <input type="file" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) up.mutate(f); e.target.value = '' }} />
              </label>
            )}
          >
            <ul className="space-y-2 p-3">
              {(d.materials ?? []).length === 0 && <li className="py-6 text-center text-[13px] text-slate-500">Belum ada materi.</li>}
              {(d.materials ?? []).map((m) => (
                <li key={m.id} className="flex items-center gap-3 rounded-lg border border-slate-200 px-3 py-2.5">
                  <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-[#d6efec] text-brand"><Icon name="fileText" size={16} /></span>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[13px] font-semibold text-slate-800">{m.nama_file}</div>
                    <div className="break-words text-xs text-slate-500">{ukuranFile(m.ukuran)}{m.nama_pengunggah ? `, diunggah ${m.nama_pengunggah}` : ''}{m.created_at ? `, ${tgl(m.created_at)}` : ''}</div>
                  </div>
                  <button className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-brand" aria-label={`Unduh ${m.nama_file}`} onClick={() => download(`/api/projects/${id}/materials/${m.id}/download`, m.nama_file).catch(fail)}><Icon name="download" size={16} /></button>
                  {can('manajemen_project', 'hapus') && <button className="rounded p-1.5 text-slate-400 hover:bg-slate-100 hover:text-red-600" aria-label={`Hapus ${m.nama_file}`} onClick={() => confirm('Hapus materi ini?') && delMat.mutate(m.id)}><Icon name="trash" size={16} /></button>}
                </li>
              ))}
            </ul>
          </Panel>
        </div>
      </div>

      <Panel
        judul="Tim per phase"
        aksi={can('manajemen_project', 'buat') && (
          <button className="inline-flex items-center gap-1 text-[13px] font-medium text-brand hover:underline" onClick={() => setPhaseForm('new')}><Icon name="plus" size={14} /> Tambah phase</button>
        )}
      >
        <PhaseMatrix phases={phases} aksi={canEdit ? aksiPhase : undefined} />
      </Panel>

      {phaseForm && (
        <PhaseModal proyekId={d.id} phase={phaseForm === 'new' ? undefined : phaseForm} nextUrutan={nextUrutan} onClose={() => setPhaseForm(null)} />
      )}
    </div>
  )
}