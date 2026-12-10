/**
 * Why it is built this way: what studies of truck driver health programs found, and what
 * the app does about each finding. Every word comes from health-content/evidence.ts.
 */
import { useContent } from '../../app/hooks.ts'
import { Card, SectionTitle } from '../../ui/Card.tsx'
import { Disclaimer } from '../../ui/SafetyCard.tsx'
import { Screen } from '../../ui/Screen.tsx'

export function Evidence() {
  const { evidence: c } = useContent()

  return (
    <Screen title={c.title} back>
      <p className="text-muted">{c.intro}</p>

      <SectionTitle>{c.honest.title}</SectionTitle>
      <p className="rounded-2xl border-2 border-brand bg-brand/10 p-4 font-bold">{c.honest.text}</p>

      <SectionTitle>{c.why.title}</SectionTitle>
      <Card>
        <p>{c.why.text}</p>
        <p className="mt-2 text-sm text-muted">{c.why.from}</p>
      </Card>

      <SectionTitle>{c.findingsTitle}</SectionTitle>
      <ul className="flex flex-col gap-3">
        {c.findings.map((finding) => (
          <li key={finding.id} className="rounded-2xl border border-line bg-surface p-4">
            <h3 className="text-lg font-bold">{finding.title}</h3>
            <p className="mt-3 text-sm font-bold text-muted">{c.foundLabel}</p>
            <p>{finding.found}</p>
            <p className="mt-3 text-sm font-bold text-muted">{c.appLabel}</p>
            <p>{finding.app}</p>
            <p className="mt-3 text-sm text-muted">{finding.from}</p>
          </li>
        ))}
      </ul>

      <SectionTitle>{c.gaps.title}</SectionTitle>
      <Card>
        <ul className="list-disc space-y-2 pl-5">
          {c.gaps.points.map((point) => (
            <li key={point.id}>{point.text}</li>
          ))}
        </ul>
      </Card>

      <p className="mt-6 text-sm text-muted">{c.about}</p>
      <Disclaimer />
    </Screen>
  )
}
