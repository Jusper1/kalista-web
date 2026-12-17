import { Fragment, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQueries, useQuery, useQueryClient } from '@tanstack/react-query'
import { errorMessage, get, getList } from '@/lib/api'
import { useAuth } from '@/auth/AuthContext'
import { Avatar, Badge, Button, Empty, ErrorBox, HeaderIconButton, PageHeader, SearchInput, Select, Spinner, Stat } from '@/components/ui'
import { Icon } from '@/components/icons'
import PhaseMatrix from '@/components/PhaseMatrix'
import RowMenu from '@/components/RowMenu'
import { iso, tglPanjang } from '@/lib/format'
import { STATUS_PROYEK_LABEL, anggotaUnik, hariAntara, phaseBerjalan, statusTampil, timeline } from '@/lib/project'
import type { Proyek, ProyekDetail } from '@/lib/project'

const TH = 'px-3 py-3 text-xs font-medium text-slate-500'

export default function ProjectList() {
  const nav = useNavigate()
  const qc = useQueryClient()
  const { me, can } = useAuth()
  const [q, setQ] = useState('')
  const [status, setStatus] = useState('')
  const [pm, setPm] = useState('')
  const [urut, setUrut] = useState('deadline')
  const [open, setOpen] = useState<number | null>(null)
  const [hariIni] = useState(() => iso(new Date()))

  const list = useQuery({ queryKey: ['project-list'], queryFn: () => getList<Proyek>('/api/proyek', { per_page: 100 }) })
  const all = useMemo(() => list.data?.data ?? [], [list.data])

  const detail = useQueries({
    queries: all.map((p) => ({ queryKey: ['project', String(p.id)], queryFn: () => get<ProyekDetail>(`/api/projects/${p.id}`), staleTime: 30_000 })),
  })
  const detailById = useMemo(() => new Map(all.map((p, i) => [p.id, detail[i]?.data])), [all, detail])
  const siap = all.length > 0 && detail.every((d) => d.isSuccess || d.isError)

  const berjalan = all.filter((p) => p.status === 'berjalan')
  const phases = berjalan.flatMap((p) => detailById.get(p.id)?.phases ?? [])
  const stat = {
    berjalan: berjalan.length,
    phaseAktif: phases.filter((x) => x.status === 'berjalan').length,
    anggota: anggotaUnik(phases).size,
    mendekati: berjalan.filter((p) => p.tanggal_selesai && hariAntara(hariIni, p.tanggal_selesai) <= 14 && hariAntara(hariIni, p.tanggal_selesai) >= 0).length,
  }
  const pmList = [...new Set(all.map((p) => p.pic_nama).filter(Boolean))] as string[]

  const rows = useMemo(() => {
    const f = all.filter(
      (p) =>
        (!status || p.status === status) && (!pm || p.pic_nama === pm) &&
        (!q || `${p.nama_proyek} ${p.klien_unit ?? ''} ${p.pic_nama ?? ''} ${p.kode_proyek}`.toLowerCase().includes(q.toLowerCase())),
    )
    const cmp: Record<string, (a: Proyek, b: Proyek) => number> = {
      deadline: (a, b) => (a.tanggal_selesai ?? '9999').localeCompare(b.tanggal_selesai ?? '9999'),
      progres: (a, b) => b.progres - a.progres,
      nama: (a, b) => a.nama_proyek.localeCompare(b.nama_proyek),
    }
    return [...f].sort(cmp[urut])
  }, [all, q, status, pm, urut])
  const draft = all.filter((p) => p.status === 'draft').length
  const bisaUbah = can('manajemen_project', 'ubah')

  return (
    <div>
      <PageHeader
        title="Manajemen Project"
        subtitle={<>{[me?.name, me?.jabatan].filter(Boolean).join(', ')} <span className="mx-1.5 opacity-60">•</span> {tglPanjang()}</>}
        actions={
          <>
            <HeaderIconButton icon="refresh" label="Segarkan" spinning={list.isFetching} onClick={() => { qc.invalidateQueries({ queryKey: ['project-list'] }); qc.invalidateQueries({ queryKey: ['project'] }) }} />
            {can('manajemen_project', 'buat') && (
              <Button variant="light" onClick={() => nav('/project/baru')}>
                <Icon name="plusCircle" size={16} /> Buat Project
              </Button>
            )}
          </>
        }
      />
      <div className="mb-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat icon="briefcase" label="Project berjalan" value={list.isSuccess ? stat.berjalan : '–'} />
        <Stat icon="layers" label="Phase aktif" value={siap || all.length === 0 ? stat.phaseAktif : '–'} />
        <Stat icon="users" label="Anggota terlibat" value={siap || all.length === 0 ? stat.anggota : '–'} />
        <Stat icon="alarm" label="Mendekati deadline" value={list.isSuccess ? stat.mendekati : '–'} />
      </div>

      <section className="rounded-2xl bg-slate-100/70 p-5">
        <h2 className="mb-3 text-[15px] font-semibold text-slate-800">Daftar project</h2>
        <div className="rounded-xl bg-white p-4 shadow-sm ring-1 ring-slate-200/70">
          <div className="mb-4 flex flex-wrap items-center gap-2.5">
            <SearchInput className="min-w-52 flex-1" placeholder="Cari nama project…" value={q} onChange={(e) => setQ(e.target.value)} />
            <Select className="!w-auto" value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="">Semua status</option>
              {Object.entries(STATUS_PROYEK_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </Select>
            <Select className="!w-auto" value={pm} onChange={(e) => setPm(e.target.value)}>
              <option value="">Semua PM</option>
              {pmList.map((n) => <option key={n}>{n}</option>)}
            </Select>
            <Select className="!w-auto" value={urut} onChange={(e) => setUrut(e.target.value)}>
              <option value="deadline">Urutkan: Deadline terdekat</option>
              <option value="progres">Urutkan: Progres tertinggi</option>
              <option value="nama">Urutkan: Nama</option>
            </Select>
          </div>

          {list.isLoading && <Spinner />}
          {list.isError && <ErrorBox msg={errorMessage(list.error)} />}
          {list.data && rows.length === 0 && (
            <Empty icon="briefcase" title={all.length === 0 ? 'Belum ada project' : 'Tidak ada project yang cocok'}>
              {all.length === 0 ? 'Project yang dibuat akan muncul di sini.' : 'Coba ubah kata kunci atau filter yang dipakai.'}
            </Empty>
          )}
          {rows.length > 0 && (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[900px] text-left text-sm">
                <thead>
                  <tr className="bg-slate-50">
                    <th className="w-9 rounded-l-lg" />
                    <th className={TH}>Project</th><th className={TH}>Project manager</th><th className={TH}>Timeline</th>
                    <th className={TH}>Progres</th><th className={TH}>Phase berjalan</th><th className={TH}>Status</th>
                    <th className="w-10 rounded-r-lg" />
                  </tr>
                </thead>
                <tbody>
                  {rows.map((p) => {
                    const d = detailById.get(p.id)
                    const pb = phaseBerjalan(d?.phases)
                    const st = statusTampil(p, hariIni)
                    const diBuka = open === p.id
                    const aksi = [
                      { label: 'Buka detail', icon: 'eye' as const, onClick: () => nav(`/project/${p.id}`) },
                      ...(bisaUbah ? [{ label: 'Edit project', icon: 'edit' as const, onClick: () => nav(`/project/${p.id}/ubah`) }] : []),
                    ]
                    return (
                      <Fragment key={p.id}>
                        <tr className={`border-t border-slate-100 ${diBuka ? 'bg-slate-50/60' : ''}`}>
                          <td className="pl-2">
                            <button aria-label={diBuka ? 'Tutup phase' : 'Buka phase'} aria-expanded={diBuka} onClick={() => setOpen(diBuka ? null : p.id)} className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700">
                              <Icon name="chevronDown" size={16} className={diBuka ? '' : '-rotate-90'} />
                            </button>
                          </td>
                          <td className="min-w-[190px] px-3 py-3.5">
                            <button className="text-left font-semibold text-slate-800 hover:text-brand" onClick={() => nav(`/project/${p.id}`)}>{p.nama_proyek}</button>
                            <div className="text-xs text-slate-500">{d ? `${d.phases?.length ?? 0} phase` : p.kode_proyek}</div>
                          </td>
                          <td className="px-3 py-3.5">
                            {p.pic_nama ? <span className="inline-flex items-center gap-2 whitespace-nowrap text-[13px] text-slate-700"><Avatar nama={p.pic_nama} size="sm" warna />{p.pic_nama}</span> : <span className="text-slate-400">—</span>}
                          </td>
                          <td className="whitespace-nowrap px-3 py-3.5 text-[13px] text-slate-700">{timeline(p.tanggal_mulai, p.tanggal_selesai)}</td>
                          <td className="px-3 py-3.5">
                            <div className="flex items-center gap-2.5">
                              <div className="h-1.5 w-20 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-brand" style={{ width: `${p.progres}%` }} /></div>
                              <span className="text-xs text-slate-600">{p.progres}%</span>
                            </div>
                          </td>
                          <td className="px-3 py-3.5">
                            {pb ? <Badge tone="berjalan" dot>Phase {pb.urutan}, {pb.nama_phase}</Badge> : <span className="text-xs text-slate-400">{d ? '—' : ''}</span>}
                          </td>
                          <td className="px-3 py-3.5"><Badge tone={st.tone} dot>{st.label}</Badge></td>
                          <td className="px-2 py-3.5 text-right"><RowMenu items={aksi} label={`Aksi ${p.nama_proyek}`} /></td>
                        </tr>
                        {diBuka && (
                          <tr className="bg-slate-50/60">
                            <td />
                            <td colSpan={7} className="pb-3 pr-3">
                              {!d ? <Spinner /> : <PhaseMatrix phases={d.phases ?? []} />}
                            </td>
                          </tr>
                        )}
                      </Fragment>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
          <p className="px-1 pt-4 text-[13px] text-slate-500">
            Menampilkan {rows.length} project{draft > 0 ? `, ${draft} masih draft` : ''}
          </p>
        </div>
      </section>
    </div>
  )
}