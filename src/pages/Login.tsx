import { useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '@/auth/AuthContext'
import { errorMessage } from '@/lib/api'
import { Button, ErrorBox, Field, Input } from '@/components/ui'

export default function Login() {
  const { login } = useAuth()
  const nav = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [remember, setRemember] = useState(false)
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setErr('')
    try {
      await login(email, password, remember)
      nav('/', { replace: true })
    } catch (e) {
      setErr(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="grid min-h-screen md:grid-cols-2">
      <div className="hidden flex-col justify-between bg-brand-dark p-10 text-white md:flex">
        <span className="text-2xl font-bold">Kalista</span>
        <div>
          <h2 className="text-3xl font-semibold leading-snug">
            Jadwal, tugas, dan request invoice tim
            <br />
            IT KUT dalam satu tempat
          </h2>
        </div>
        <span className="text-xs text-white/60">© 2026 PT Kinarya Utama Teknik</span>
      </div>
      <div className="grid place-items-center p-6">
        <form onSubmit={submit} className="w-full max-w-sm space-y-4">
          <div>
            <h1 className="text-xl font-semibold">Masuk ke Kalista</h1>
            <p className="text-sm text-slate-500">Pakai email kantor dan password akun Kalista kamu.</p>
          </div>
          {err && <ErrorBox msg={err} />}
          <Field label="Email Kantor">
            <Input type="email" placeholder="nama@kisel.co.id" value={email} onChange={(e) => setEmail(e.target.value)} required />
          </Field>
          <Field label="Password">
            <Input type="password" placeholder="Masukkan password" value={password} onChange={(e) => setPassword(e.target.value)} required />
          </Field>
          <div className="flex items-center justify-between text-sm">
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
              Ingat saya di perangkat ini
            </label>
            <Link to="/lupa-password" className="text-brand hover:underline">
              Lupa password?
            </Link>
          </div>
          <Button className="w-full" disabled={busy}>
            {busy ? 'Masuk…' : 'Masuk'}
          </Button>
          <p className="text-center text-sm text-slate-500">
            Belum punya akun? <span className="font-medium text-brand">Hubungi Admin IT</span>
          </p>
        </form>
      </div>
    </div>
  )
}
