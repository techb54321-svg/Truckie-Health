import { appSettings } from '@settings'

export function App() {
  return (
    <main className="flex h-full flex-col items-center justify-center gap-2 p-6 text-center">
      <h1 className="text-3xl font-bold">{appSettings.name}</h1>
      <p className="text-muted">{appSettings.tagline}</p>
    </main>
  )
}
