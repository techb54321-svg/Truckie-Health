import { useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { useAppState } from '../../app/AppState.tsx'
import { Button } from '../../ui/Button.tsx'
import { Field } from '../../ui/Controls.tsx'
import { Screen } from '../../ui/Screen.tsx'
import { errorKey } from './errors.ts'

export function SignIn() {
  const { t } = useTranslation()
  const { signIn } = useAppState()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const submit = (event: FormEvent) => {
    event.preventDefault()
    setBusy(true)
    setError(null)
    signIn(email.trim(), password)
      .catch((e: unknown) => setError(t(errorKey(e))))
      .finally(() => setBusy(false))
  }

  return (
    <Screen title={t('auth.signIn')} back="/welcome">
      <form onSubmit={submit} className="flex flex-col gap-5" noValidate>
        <Field label={t('auth.email')} type="email" autoComplete="email" inputMode="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        <Field label={t('auth.password')} type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
        {error ? (
          <p role="alert" className="font-bold text-stop">
            {error}
          </p>
        ) : null}
        <Button type="submit" size="xl" full disabled={busy || !email.trim() || !password}>
          {busy ? t('common.loading') : t('auth.signIn')}
        </Button>
        <p className="text-sm text-muted">{t('auth.forgotNote')}</p>
      </form>
    </Screen>
  )
}
