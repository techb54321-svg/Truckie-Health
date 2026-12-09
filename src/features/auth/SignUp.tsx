import { useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { appSettings } from '../../../app.settings.ts'
import { useAppState } from '../../app/AppState.tsx'
import { Button } from '../../ui/Button.tsx'
import { Field } from '../../ui/Controls.tsx'
import { Screen } from '../../ui/Screen.tsx'
import { errorKey } from './errors.ts'

export const MIN_PASSWORD = 10

export function SignUp() {
  const { t } = useTranslation()
  const { signUp } = useAppState()
  const [displayName, setDisplayName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const tooShort = password.length > 0 && password.length < MIN_PASSWORD
  const ready = displayName.trim().length > 0 && email.trim().length > 3 && password.length >= MIN_PASSWORD

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (!ready) return
    setBusy(true)
    setError(null)
    signUp({ email: email.trim(), password, displayName: displayName.trim() })
      .catch((e: unknown) => setError(t(errorKey(e))))
      .finally(() => setBusy(false))
  }

  return (
    <Screen title={t('auth.createAccount')} back="/welcome">
      <form onSubmit={submit} className="flex flex-col gap-5" noValidate>
        {appSettings.demoBuild ? <p className="rounded-2xl border border-line bg-surface p-4">{t('auth.demoBuildWarning')}</p> : null}
        <Field label={t('auth.name')} hint={t('auth.nameHint')} autoComplete="given-name" maxLength={40} required value={displayName} onChange={(e) => setDisplayName(e.target.value)} />
        <Field label={t('auth.email')} type="email" autoComplete="email" inputMode="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        <Field
          label={t('auth.password')}
          hint={t('auth.passwordHint', { count: MIN_PASSWORD })}
          error={tooShort ? t('auth.passwordHint', { count: MIN_PASSWORD }) : null}
          type="password"
          autoComplete="new-password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        {error ? (
          <p role="alert" className="font-bold text-stop">
            {error}
          </p>
        ) : null}
        <Button type="submit" size="xl" full disabled={busy || !ready}>
          {busy ? t('common.loading') : t('auth.createAccount')}
        </Button>
        <p className="text-sm text-muted">{t('auth.nextStepNote')}</p>
      </form>
    </Screen>
  )
}
