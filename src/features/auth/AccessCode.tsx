import { KeyRound } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { useAppState } from '../../app/AppState.tsx'
import { Button } from '../../ui/Button.tsx'
import { Field } from '../../ui/Controls.tsx'
import { errorKey } from './errors.ts'

/** New accounts need an access code before they can use the app, so only invited people get in. */
export function AccessCode() {
  const { t } = useTranslation()
  const { redeemCode, signOut } = useAppState()
  const [code, setCode] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const submit = (event: FormEvent) => {
    event.preventDefault()
    setBusy(true)
    setError(null)
    redeemCode(code.trim())
      .then((ok) => {
        if (!ok) setError(t('auth.codeWrong'))
      })
      .catch((e: unknown) => setError(t(errorKey(e))))
      .finally(() => setBusy(false))
  }

  return (
    <main className="mx-auto flex h-full max-w-xl flex-col justify-center gap-6 overflow-y-auto p-6">
      <div className="text-center">
        <KeyRound aria-hidden className="mx-auto size-16 text-brand" />
        <h1 className="mt-4 text-3xl font-bold">{t('auth.codeTitle')}</h1>
        <p className="mt-2 text-lg text-muted">{t('auth.codeText')}</p>
      </div>
      <form onSubmit={submit} className="flex flex-col gap-5" noValidate>
        <Field label={t('auth.codeLabel')} autoCapitalize="characters" autoComplete="off" autoCorrect="off" spellCheck={false} required value={code} onChange={(e) => setCode(e.target.value)} error={error} />
        <Button type="submit" size="xl" full disabled={busy || code.trim().length < 4}>
          {busy ? t('common.loading') : t('common.continue')}
        </Button>
        <Button variant="ghost" full onClick={() => void signOut()}>
          {t('settings.signOut')}
        </Button>
      </form>
    </main>
  )
}
