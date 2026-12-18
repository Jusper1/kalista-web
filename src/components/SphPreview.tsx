import { hitungBiaya, hitungTimeline, KOP, rupiah } from '@/lib/sph'
import type { SphData } from '@/lib/sph'
import { tgl } from '@/lib/format'

const kolomPage = 'sph-page rounded-lg border border-slate-200 bg-white p-8 text-[13px] leading-relaxed text-slate-700 shadow-sm'

function Kop() {
  return (
    <div className="text-right">
      <div className="text-[15px] font-bold text-brand">{KOP.perusahaan}</div>
      <div className="text-[11px] text-slate-500">{KOP.naungan}</div>
    </div>
  )
}

/** Pratinjau dokumen SPH: surat, Lampiran 1 (biaya), Lampiran 2 (timeline). Dipakai juga untuk cetak/PDF. */
export default function SphPreview({ sph, namaProyek }: { sph: SphData; namaProyek: string }) {
  const biaya = hitungBiaya(sph.items)
  const hit = hitungTimeline(sph.timeline)
  const alamat = sph.alamat.split(/\n|,\s*/).map((x) => x.trim()).filter(Boolean)
  const [namaTtd, ...jab] = sph.penanda_tangan.split(',')
  const nomor = sph.nomor_surat || '—'
  const mingguan = sph.timeline.mode === 'rentang' && hit.total > 45
  const kolom = Math.max(1, mingguan ? Math.ceil(hit.total / 7) : hit.total)
  const idx = (n: number) => (mingguan ? Math.floor(n / 7) : n)

  return (
    <div className="sph-print space-y-5">
      {/* Surat */}
      <article className={kolomPage}>
        <div className="flex items-start justify-between gap-4">
          <div>
            <div>{KOP.kota}, {sph.tanggal_surat ? tgl(sph.tanggal_surat) : '—'}</div>
            <div>No: {nomor}</div>
          </div>
          <Kop />
        </div>
        <div className="mt-5">
          <div className="font-semibold text-slate-900">Kepada Yth.</div>
          {sph.kepada && <div className="font-semibold text-slate-900">{sph.kepada}</div>}
          {sph.jabatan && <div className="font-semibold text-slate-900">{sph.jabatan}</div>}
          {alamat.map((a, i) => <div key={i}>{a}</div>)}
        </div>
        <p className="mt-4 font-semibold text-slate-900">Perihal: {sph.perihal || '—'}</p>
        <p className="mt-4">Dengan hormat,</p>
        <p className="mt-3">Pertama-tama kami sampaikan terima kasih atas kesempatan dan kepercayaan yang diberikan oleh {sph.instansi || '…'} kepada {KOP.namaSingkat}.</p>
        <p className="mt-3">Menindaklanjuti {sph.menindaklanjuti ? sph.menindaklanjuti.charAt(0).toLowerCase() + sph.menindaklanjuti.slice(1) : '…'}, dengan ini kami mengajukan Surat Penawaran Harga (SPH) untuk pekerjaan tersebut.</p>
        <p className="mt-3">Kami berharap penawaran ini sesuai dengan yang diharapkan. Apabila ada pertanyaan atau hal yang ingin didiskusikan, silakan menghubungi {sph.narahubung ? `Sdri. ${sph.narahubung}` : '…'}.</p>
        <p className="mt-3">Demikian disampaikan, atas perhatiannya kami ucapkan terima kasih.</p>
        <p className="mt-5 font-semibold text-slate-900">Salam hormat,</p>
        <div className="my-3 flex h-16 w-44 items-center justify-center rounded border border-dashed border-slate-300 text-[11px] text-slate-400">Belum ditandatangani</div>
        <div className="font-semibold text-slate-900 underline">{namaTtd || '—'}</div>
        {jab.length > 0 && <div>{jab.join(',').trim()}</div>}
        <div className="mt-4">
          <div>Lampiran:</div>
          <div>1. {sph.perihal || 'Penawaran'}</div>
          <div>2. Timeline development aplikasi</div>
        </div>
        <div className="mt-6 border-t border-slate-200 pt-2 text-[10px] leading-snug text-slate-500">
          {KOP.footer.map((l) => <div key={l}>{l}</div>)}
        </div>
      </article>

      {/* Lampiran 1 */}
      <article className={kolomPage}>
        <div className="flex items-start justify-between gap-4">
          <div className="font-semibold text-slate-900">Lampiran 1 surat No: {nomor}</div>
          <Kop />
        </div>
        <p className="mt-1 text-slate-500">Perihal: {sph.perihal || '—'}</p>
        <p className="mt-4 font-semibold text-slate-900">{namaProyek}</p>
        <table className="mt-2 w-full text-left text-[12px]">
          <thead>
            <tr className="bg-slate-50 text-slate-500"><th className="px-2 py-2">No</th><th className="px-2 py-2">Service</th><th className="px-2 py-2">Deskripsi</th><th className="px-2 py-2">Qty</th><th className="px-2 py-2 text-right">Price</th><th className="px-2 py-2 text-right">Amount</th></tr>
          </thead>
          <tbody>
            {sph.items.map((it, i) => (
              <tr key={i} className="border-t border-slate-100 align-top">
                <td className="px-2 py-2">{i + 1}</td>
                <td className="px-2 py-2">{it.service}</td>
                <td className="whitespace-pre-line px-2 py-2">{it.deskripsi}</td>
                <td className="px-2 py-2">{it.qty}</td>
                <td className="whitespace-nowrap px-2 py-2 text-right">{rupiah(it.harga)}</td>
                <td className="whitespace-nowrap px-2 py-2 text-right">{rupiah(it.qty * it.harga)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <dl className="ml-auto mt-4 w-64 space-y-1.5">
          <div className="flex justify-between"><dt className="text-slate-500">Total</dt><dd>{rupiah(biaya.total)}</dd></div>
          <div className="flex justify-between"><dt className="text-slate-500">PPN 11%</dt><dd>{rupiah(biaya.ppn)}</dd></div>
          <div className="flex justify-between border-t border-slate-200 pt-1.5 font-semibold text-slate-900"><dt>Grand total</dt><dd>{rupiah(biaya.grand)}</dd></div>
        </dl>
        {sph.syarat && (
          <div className="mt-5">
            <div className="font-semibold text-slate-900">Syarat dan ketentuan</div>
            <p className="whitespace-pre-line">{sph.syarat}</p>
          </div>
        )}
      </article>

      {/* Lampiran 2 */}
      <article className={kolomPage}>
        <div className="flex items-start justify-between gap-4">
          <div className="font-semibold text-slate-900">Lampiran 2 surat No: {nomor}</div>
          <Kop />
        </div>
        <p className="mt-1 text-slate-500">Timeline development aplikasi</p>
        {hit.rows.length === 0 ? (
          <p className="py-8 text-center text-slate-400">Belum ada aktivitas timeline.</p>
        ) : (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full border-collapse text-left text-[11px]">
              <thead>
                <tr className="bg-slate-50 text-slate-500">
                  <th className="px-2 py-1.5">No</th><th className="px-2 py-1.5">Aktivitas</th><th className="px-2 py-1.5">Mulai</th><th className="px-2 py-1.5">Durasi</th>
                  {Array.from({ length: kolom }, (_, i) => <th key={i} className="w-4 px-0 text-center text-[9px] font-normal">{i + 1}</th>)}
                </tr>
              </thead>
              <tbody>
                {hit.rows.map((r) => (
                  <tr key={r.id} className={`border-t border-slate-100 ${r.kind === 'grup' ? 'bg-slate-50 font-semibold text-slate-900' : ''}`}>
                    <td className="px-2 py-1.5">{r.no}</td>
                    <td className="px-2 py-1.5" style={{ paddingLeft: 8 + r.level * 12 }}>{r.nama}</td>
                    <td className="whitespace-nowrap px-2 py-1.5">{r.start == null ? '—' : sph.timeline.mode === 'mandays' ? `Hari ${r.start + 1}` : tgl(r.kind === 'aktivitas' ? r.tgl_mulai : hit.awal)}</td>
                    <td className="whitespace-nowrap px-2 py-1.5">{r.start == null || r.end == null ? '—' : `${r.end - r.start + 1} hari`}</td>
                    {Array.from({ length: kolom }, (_, i) => {
                      const on = r.start != null && r.end != null && i >= idx(r.start) && i <= idx(r.end)
                      return <td key={i} className={`p-0 ${on ? (r.kind === 'grup' ? 'bg-brand/60' : 'bg-brand') : ''}`}>&nbsp;</td>
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="mt-3 text-right font-semibold text-slate-900">Total {hit.total} {sph.timeline.mode === 'mandays' ? 'mandays' : 'hari'}</p>
          </div>
        )}
      </article>
    </div>
  )
}