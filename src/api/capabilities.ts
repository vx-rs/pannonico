// Imports
// -----------------------------------------------------------------------------
// Internal
import { PannonicoError } from './pannonico-error.js'
import { runCommand } from './run-command.js'

// Types
import type {
  ExecutionOptions,
  PannonicoResult,
  PannonicoCapabilities,
  CapabilitiesOptions,
} from './types.js'

// Functions
// -----------------------------------------------------------------------------
/**
 * Prints the features compiled into the installed binary. Use the result
 * to check its edition and runtime limits without loading a project.
 * `stdout` contains the CLI text. With `help` set, it contains usage instead.
 */
export const capabilities = async (
  options: CapabilitiesOptions = {},
  execution: ExecutionOptions = {},
): Promise<PannonicoResult> =>
  runCommand(['capabilities', ...(options.help ? ['--help'] : [])], execution)

/** A discovery response and its capability map must both be JSON objects. */
const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

/**
 * Reads the effective capabilities of this installation without opening a site.
 * Reject an unknown response format, but keep independent valid revisions when
 * another entry is malformed. Future IDs can pass through without an API update.
 */
export const readCapabilities = async (
  execution: ExecutionOptions = {},
): Promise<PannonicoCapabilities> => {
  const result = await runCommand(['capabilities', '--json'], execution)
  let data: unknown
  try {
    data = JSON.parse(result.stdout)
  } catch (cause) {
    throw new PannonicoError('Invalid Pannonico capability JSON', result, {
      cause,
    })
  }
  if (
    !isObject(data) ||
    data['schemaVersion'] !== 1 ||
    typeof data['version'] !== 'string' ||
    typeof data['edition'] !== 'string' ||
    typeof data['target'] !== 'string' ||
    !isObject(data['capabilities'])
  ) {
    throw new PannonicoError(
      'Invalid or unsupported Pannonico capability response',
      result,
    )
  }

  const entries = Object.entries(data['capabilities']).filter(
    (entry): entry is [string, number] => {
      const [id, revision] = entry
      return (
        id !== '' &&
        typeof revision === 'number' &&
        Number.isSafeInteger(revision) &&
        revision > 0
      )
    },
  )
  return {
    schemaVersion: 1,
    version: data['version'],
    edition: data['edition'],
    target: data['target'],
    capabilities: Object.fromEntries(entries),
  }
}
