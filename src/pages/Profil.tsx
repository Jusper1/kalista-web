import { useState } from 'react'
import type { FormEvent } from 'react'
import { useMutation } from '@tanstack/react-query'
import { errorMessage, send } from '@/lib/api'
import { useAuth } from '@/auth/AuthContext'
import { Button, Card, ErrorBox, Field, Input, PageHeader } from '@/components/ui'
import SignatureCard from '@/components/SignatureCard'

export default function Profil() {
  const { me, reload } = useAuth()
  const [name, setName] = useState(me?.name ?? '')
  const [pw, setPw] = useState({ password_lama: '', password_baru: '' })
  const [msg, setMsg] = useState('')
  const [err, setErr] = useState('')

  const simpan = useMutation({
    mutationFn: () => send('put', '/api/me', { name }),
    onSuccess: async () => {
      await reload()
      setMsg('Profil disimpan')
    },
    onError: (e) => setErr(errorMessage(e)),
  })
  const ganti = useMutation({
    mutationFn: () => send('put', '/api/me/password', pw),
    onSuccess: () => {
      setPw({ password_lama: '', password_baru: '' })
      setMsg('Password diubah')
    },
    onError: (e) => setErr(errorMessage(e)),
  })
  const onSave = (e: FormEvent) => {
    e.preventDefault()
    setMsg('')
    setErr('')
    simpan.mutate()
  }
  const onPw = (e: FormEvent) => {
    e.preventDefault()
    setMsg('')
    setErr('')
    ganti.mutate()
  }

  return (
    <div className="space-y-4">
      <PageHeader title="Profil Saya" subtitle="Kelola informasi akun dan keamanan" />
      {err && <ErrorBox msg={err} />}
      {msg && <div className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{msg}</div>}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <form onSubmit={onSave} className="space-y-3">
            <h3 className="font-semibold">Informasi Akun</h3>
            <Field label="Nama lengkap"><Input value={name} onChange={(e) => setName(e.target.value)} required /></Field>
            <Field label="Email"><Input value={me?.email ?? ''} disabled /></Field>
            <Field label="Role"><Input value={me?.nama_role ?? '-'} disabled /></Field>
            <Button disabled={simpan.isPending}>Simpan</Button>
          </form>
        </Card>
        <SignatureCard />
        <Card>
          <form onSubmit={onPw} className="space-y-3">
            <h3 className="font-semibold">Ganti Password</h3>
            <Field label="Password lama"><Input type="password" value={pw.password_lama} onChange={(e) => setPw({ ...pw, password_lama: e.target.value })} required /></Field>
            <Field label="Password baru" hint="Minimal 8 karakter"><Input type="password" minLength={8} value={pw.password_baru} onChange={(e) => setPw({ ...pw, password_baru: e.target.value })} required /></Field>
            <Button disabled={ganti.isPending}>Ubah password</Button>
          </form>
        </Card>
      </div>
    </div>
  )
}
