/**
 * The safety cards: "Call 000", "See your GP", Lifeline 13 11 14 and friends.
 * The words and phone numbers come from health-content/safety.ts.
 */
import { HeartPulse, LifeBuoy, Phone, Siren, Stethoscope, TriangleAlert } from 'lucide-react'
import type { Content } from '../../health-content/index.ts'
import type { Action } from '../../health-content/schema.ts'
import { useContent } from '../app/hooks.ts'

type SafetyCard = Content['safety']['cards'][number]

const TONE: Record<SafetyCard['tone'], { box: string; icon: typeof Siren; iconColour: string }> = {
  emergency: { box: 'border-stop bg-stop/10', icon: Siren, iconColour: 'text-stop' },
  gp: { box: 'border-caution bg-caution/10', icon: Stethoscope, iconColour: 'text-caution' },
  support: { box: 'border-brand bg-brand/10', icon: LifeBuoy, iconColour: 'text-brand' },
  caution: { box: 'border-caution bg-caution/10', icon: TriangleAlert, iconColour: 'text-caution' },
}

export function SafetyCardView({ id, showSigns = false }: { id: string; showSigns?: boolean }) {
  const { safety } = useContent()
  const card = safety.cards.find((c) => c.id === id)
  if (!card) return null
  const tone = TONE[card.tone]
  const Icon = tone.icon
  return (
    <section role="alert" className={`rounded-2xl border-2 p-4 ${tone.box}`}>
      <div className="flex items-start gap-3">
        <Icon aria-hidden className={`mt-0.5 size-8 shrink-0 ${tone.iconColour}`} />
        <div className="min-w-0">
          <h3 className="text-xl font-bold">{card.title}</h3>
          <p className="mt-1">{card.text}</p>
        </div>
      </div>
      {showSigns && card.tone === 'emergency' ? (
        <ul className="mt-3 list-disc space-y-1 pl-6 text-sm">
          {safety.emergency.warningSigns.map((sign) => (
            <li key={sign}>{sign}</li>
          ))}
        </ul>
      ) : null}
      {card.tel && card.callLabel ? (
        <a
          href={`tel:${card.tel}`}
          className={`mt-4 flex min-h-14 items-center justify-center gap-3 rounded-2xl px-5 text-lg font-bold ${card.tone === 'emergency' ? 'bg-stop text-on-light' : 'bg-brand text-on-brand'}`}
        >
          <Phone aria-hidden className="size-6" />
          {card.callLabel}
        </a>
      ) : null}
    </section>
  )
}

/** Which safety card goes with the action a threshold band asks for. The list is in health-content/safety.ts. */
export function cardForAction(safety: Content['safety'], action: Action): string | null {
  const cards: Partial<Record<Action, string>> = safety.actionCards
  return cards[action] ?? null
}

/** One line shown under anything health-related. */
export function Disclaimer() {
  const { safety } = useContent()
  return (
    <p className="mt-6 flex items-start gap-2 text-sm text-muted">
      <HeartPulse aria-hidden className="mt-0.5 size-4 shrink-0" />
      {safety.disclaimer.short}
    </p>
  )
}

/** Lifeline is shown on every screen that touches mental health. */
export function LifelineLine() {
  const { safety } = useContent()
  const lifeline = safety.supportLines[0]
  return (
    <a href={`tel:${lifeline.tel}`} className="flex min-h-12 items-center gap-2 text-sm text-muted underline">
      <LifeBuoy aria-hidden className="size-5 shrink-0 text-brand" />
      <span>
        {lifeline.name} {lifeline.number} · {lifeline.hours}
      </span>
    </a>
  )
}
