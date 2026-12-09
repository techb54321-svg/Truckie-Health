import { BackendError } from '../../data/backend.ts'

/** The words to show for a sign-in problem (see "auth.errors" in the language files). */
export function errorKey(error: unknown): string {
  return `auth.errors.${error instanceof BackendError ? error.code : 'unknown'}`
}
