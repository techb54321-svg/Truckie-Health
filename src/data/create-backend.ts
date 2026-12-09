/**
 * Picks the server the app talks to.
 * With no server address set, the app runs as a demo only (nothing leaves the phone).
 */
import { NoBackend, type Backend } from './backend.ts'

export function createBackend(): Backend {
  return new NoBackend()
}
