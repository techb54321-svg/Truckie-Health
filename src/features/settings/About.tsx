/** About and safety: what the app is (and is not), emergency numbers, and support lines. */
import { Phone } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import pkg from '../../../package.json' with { type: 'json' }
import { appSettings } from '../../../app.settings.ts'
import { useContent } from '../../app/hooks.ts'
import { Card, SectionTitle } from '../../ui/Card.tsx'
import { SafetyCardView } from '../../ui/SafetyCard.tsx'
import { Screen } from '../../ui/Screen.tsx'

export function About() {
  const { t } = useTranslation()
  const { safety } = useContent()

  return (
    <Screen title={t('about.title')} back>
      <Card>
        <h2 className="text-2xl font-bold">{appSettings.name}</h2>
        <p className="text-muted">{appSettings.tagline}</p>
        <p className="mt-3">{safety.disclaimer.long}</p>
        {appSettings.demoBuild ? <p className="mt-3 font-bold">{t('about.demoBuild')}</p> : null}
        <p className="mt-3 text-sm text-muted">{t('about.version', { version: pkg.version })}</p>
      </Card>

      <SectionTitle>{t('about.emergencyTitle')}</SectionTitle>
      <SafetyCardView id="call-000" showSigns />

      <SectionTitle>{t('about.supportTitle')}</SectionTitle>
      <ul className="flex flex-col gap-3">
        {safety.supportLines.map((line) => (
          <li key={line.id} className="rounded-2xl border border-line bg-surface p-4">
            <p className="text-lg font-bold">{line.name}</p>
            <p className="text-muted">{line.about}</p>
            <p className="text-sm text-muted">{line.hours}</p>
            <a href={`tel:${line.tel}`} className="mt-3 flex min-h-14 items-center justify-center gap-3 rounded-2xl border border-line bg-raised px-5 text-lg font-bold">
              <Phone aria-hidden className="size-6 text-brand" />
              {t('about.call', { number: line.number })}
            </a>
          </li>
        ))}
      </ul>

      <SectionTitle>{t('about.contentTitle')}</SectionTitle>
      <Card className="flex flex-col gap-2">
        <p>{t('about.contentText')}</p>
        <p className="text-sm text-muted">{t('about.foodText')}</p>
      </Card>
    </Screen>
  )
}
