import { useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { errorMessage, send } from '@/lib/api'
import { Button, ErrorBox, Field, Input } from '@/components/ui'

function Shell({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="grid min-h-screen place-items-center p-6">
      <div className="w-full max-w-sm space-y-4">
        <h1 className="text-xl font-semibold">{title}</h1>
        {children}
        <Link to="/login" className="block text-center text-sm text-brand hover:underline">
          Kembali ke halaman masuk
        </Link>
      </div>
    </div>
  )
}

export function ForgotPassword() {
  const [email, setEmail] = useState('')
  const [msg, setMsg] = useState('')
  const [err, setErr] = useState('')
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setErr('')
    try {
      const r = await send<{ message: string }>('post', '/auth/forgot-password', { email })
      setMsg(r.message)
    } catch (e) {
      setErr(errorMessage(e))
    }
  }
  return (
    <Shell title="Lupa password">
      <form onSubmit={submit} className="space-y-4">
        {err && <ErrorBox msg={err} />}
        {msg && <div className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{msg}</div>}
        <Field label="Email Kantor">
          <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </Field>
        <Button className="w-full">Kirim tautan reset</Button>
      </form>
    </Shell>
  )
}

export function ResetPassword() {
  const [sp] = useSearchParams()
  const [password, setPassword] = useState('')
  const [done, setDone] = useState(false)
  const [err, setErr] = useState('')
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setErr('')
    try {
      await send('post', '/auth/reset-password', { token: sp.get('token') ?? '', password })
      setDone(true)
    } catch (e) {
      setErr(errorMessage(e))
    }
  }
  return (
    <Shell title="Atur password baru">
      {done ? (
        <div className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-700">Password berhasil diubah. Silakan masuk.</div>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          {err && <ErrorBox msg={err} />}
          <Field label="Password baru" hint="Minimal 8 karakter">
            <Input type="password" minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} required />
          </Field>
          <Button className="w-full">Simpan</Button>
        </form>
      )}
    </Shell>
  )
}
