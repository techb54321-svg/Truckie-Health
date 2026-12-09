/** The box at the bottom of a chat where the driver types a message. */
import { SendHorizontal } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'

export interface ComposerProps {
  label: string
  placeholder: string
  maxLength: number
  disabled?: boolean
  onSend: (text: string) => void
}

export function Composer({ label, placeholder, maxLength, disabled, onSend }: ComposerProps) {
  const { t } = useTranslation()
  const [text, setText] = useState('')
  const clean = text.trim()

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (!clean || disabled) return
    onSend(clean)
    setText('')
  }

  return (
    <form onSubmit={submit} className="border-t border-line bg-bg px-4 py-3">
      <div className="flex items-end gap-2">
        <label className="min-w-0 flex-1">
          <span className="sr-only">{label}</span>
          <textarea
            rows={2}
            value={text}
            maxLength={maxLength}
            placeholder={placeholder}
            disabled={disabled}
            onChange={(e) => setText(e.target.value)}
            className="block w-full resize-none rounded-2xl border border-line bg-surface px-4 py-3 text-lg outline-none focus:border-brand disabled:opacity-50"
          />
        </label>
        <button type="submit" aria-label={t('coach.send')} disabled={!clean || disabled} className="flex size-14 shrink-0 items-center justify-center rounded-2xl bg-brand text-on-brand disabled:opacity-40">
          <SendHorizontal aria-hidden className="size-7" />
        </button>
      </div>
      {text.length > maxLength * 0.8 ? (
        <p className="mt-1 text-right text-sm text-muted">{t('coach.charsLeft', { count: maxLength - text.length })}</p>
      ) : null}
    </form>
  )
}

/** A chat bubble. The driver's messages sit on the right; everything else on the left. */
export function Bubble({ mine, label, text, footnote }: { mine: boolean; label?: string; text: string; footnote?: string }) {
  return (
    <div className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
      <div className={`max-w-[85%] rounded-2xl px-4 py-3 ${mine ? 'bg-brand text-on-brand' : 'border border-line bg-surface'}`}>
        {label ? <p className="mb-1 text-sm font-bold opacity-80">{label}</p> : null}
        <p className="whitespace-pre-wrap text-lg">{text}</p>
        {footnote ? <p className="mt-1 text-sm opacity-70">{footnote}</p> : null}
      </div>
    </div>
  )
}
