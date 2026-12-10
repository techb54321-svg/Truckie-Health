/**
 * Free phone coaching: health coaching lines that state governments already pay for.
 *
 * The app only lists them. It does not refer anyone and it tells the services nothing.
 * The services, numbers and wording live in health-content/phone-coaching.ts.
 */
import { Phone } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useContent } from '../../app/hooks.ts'
import { Disclaimer } from '../../ui/SafetyCard.tsx'
import { Screen } from '../../ui/Screen.tsx'

export function PhoneCoaching() {
  const { t } = useTranslation()
  const { phoneCoaching: c } = useContent()

  return (
    <Screen title={t('more.phoneCoaching.title')} back>
      <p>{c.intro}</p>
      <p className="mt-2 font-bold">{c.rules}</p>

      <ul className="mt-4 flex flex-col gap-3">
        {c.services.map((service) => (
          <li key={service.id} className="rounded-2xl border border-line bg-surface p-4">
            <p className="text-sm font-bold text-muted">{service.place}</p>
            <p className="text-lg font-bold">{service.name}</p>
            <p className="text-muted">{service.who}</p>
            <a href={`tel:${service.tel}`} className="mt-3 flex min-h-14 items-center justify-center gap-3 rounded-2xl border border-line bg-raised px-5 text-lg font-bold">
              <Phone aria-hidden className="size-6 shrink-0 text-brand" />
              {t('about.call', { number: service.phone })}
            </a>
          </li>
        ))}
      </ul>

      <ul className="mt-4 list-disc space-y-2 pl-5 text-sm text-muted">
        {c.notes.map((note) => (
          <li key={note}>{note}</li>
        ))}
      </ul>
      <Disclaimer />
    </Screen>
  )
}
