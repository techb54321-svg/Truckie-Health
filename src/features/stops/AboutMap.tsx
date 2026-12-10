/** "About this map": what the pins mean, the street detail switch, and where the map data comes from. */
import { useTranslation } from 'react-i18next'
import { appSettings } from '../../../app.settings.ts'
import { STOP_KINDS } from '../../domain/map-files.ts'
import { formatDate } from '../../lib/format.ts'
import { loadCredits, useMapFile } from '../../lib/map-data.ts'
import { Card } from '../../ui/Card.tsx'
import { Toggle } from '../../ui/Controls.tsx'
import { Sheet } from '../../ui/Sheet.tsx'
import { KindBadge } from './words.tsx'

export function AboutMap({ open, onClose, street, onStreet }: { open: boolean; onClose: () => void; street: boolean; onStreet: (on: boolean) => void }) {
  const { t, i18n } = useTranslation()
  const credits = useMapFile(loadCredits).data
  // The national list of rest areas can be left out when the map is built. The credits say whether it is in.
  const national = credits?.credits.some((credit) => credit.id === 'national')
  return (
    <Sheet title={t('stops.about')} open={open} onClose={onClose}>
      <h3 className="font-bold">{t('stops.legendTitle')}</h3>
      <ul className="mt-2 flex flex-col gap-3">
        {STOP_KINDS.map((kind) => (
          <li key={kind} className="flex items-center gap-3">
            <KindBadge kind={kind} />
            <span className="min-w-0 flex-1">
              <span className="block font-bold">{t(`stops.kind.${kind}`)}</span>
              <span className="block text-sm text-muted">{t(`stops.kindText.${kind}`)}</span>
            </span>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-sm text-muted">
        {credits ? <>{national ? t('stops.coverage.national') : t('stops.coverage.plain')} </> : null}
        {t('stops.checkSigns')}
      </p>

      {appSettings.features.onlineStreetDetail ? (
        <Card className="mt-5">
          <h3 className="sr-only">{t('stops.street.title')}</h3>
          <Toggle checked={street} onChange={onStreet} label={t('stops.street.label')} text={t('stops.street.text')} />
        </Card>
      ) : null}

      <h3 className="mt-5 font-bold">{t('stops.maps.title')}</h3>
      <p className="text-sm text-muted">{t('stops.maps.text')}</p>

      <h3 className="mt-5 font-bold">{t('stops.creditsTitle')}</h3>
      {credits ? (
        <>
          <ul className="mt-1 flex flex-col gap-3 text-sm">
            {credits.credits.map((credit) => (
              <li key={credit.id}>
                <span className="block font-bold">{credit.what}</span>
                <span className="block text-muted">{credit.by}</span>
                <span className="block text-muted">
                  {t('stops.licence', { licence: credit.licence })}{' '}
                  <a href={credit.link} target="_blank" rel="noreferrer" className="break-all underline">
                    {credit.link}
                  </a>
                </span>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-sm text-muted">{t('stops.built', { date: formatDate(credits.built, i18n.language, { day: 'numeric', month: 'long', year: 'numeric' }) })}</p>
        </>
      ) : null}
    </Sheet>
  )
}
