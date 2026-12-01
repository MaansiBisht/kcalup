'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { supabaseBrowser } from '@/lib/supabase-browser'
import { Field } from '@/components/Field'

/**
 * Where the recovery email lands (via /auth/callback?next=/reset-password).
 * The code exchange creates a session, but the user still has to pick a new
 * password here — without this page the link was effectively a login link.
 */
export default function ResetPasswordPage() {
  const router = useRouter()
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    if (password !== confirm) return setError('Passwords do not match.')

    setBusy(true)
    setError(null)

    const { error: updateError } = await supabaseBrowser().auth.updateUser({ password })
    setBusy(false)
    if (updateError) return setError(updateError.message)

    router.replace('/')
    router.refresh()
  }

  return (
    <main className="flex flex-1 flex-col justify-center px-6 py-12">
      <p className="text-2xl font-bold tracking-tight text-ink">kcalup</p>
      <h1 className="mt-8 text-[1.75rem] leading-tight font-bold tracking-tight text-ink">
        Choose a new password
      </h1>

      <form method="post" onSubmit={submit} className="mt-8 space-y-3">
        <Field
          label="New password"
          value={password}
          onChange={setPassword}
          type="password"
          autoComplete="new-password"
          required
          minLength={8}
        />
        <Field
          label="Confirm password"
          value={confirm}
          onChange={setConfirm}
          type="password"
          autoComplete="new-password"
          required
          minLength={8}
        />

        {error && (
          <p role="alert" className="rounded-tile bg-cream px-4 py-3 text-sm text-ink">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={busy}
          className="w-full rounded-card bg-graphite py-3.5 text-[0.9375rem] font-semibold text-white transition-transform active:scale-[0.985] disabled:opacity-60"
        >
          {busy ? 'Working…' : 'Update password'}
        </button>
      </form>
    </main>
  )
}
