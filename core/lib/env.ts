import { readFileSync, existsSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { CliError } from './output.js'

// Walk up from core/lib/ to the repo root, where .env lives.
const __repoRoot = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const __envPath = join(__repoRoot, '.env')

if (existsSync(__envPath)) {
  for (const line of readFileSync(__envPath, 'utf8').split('\n')) {
    const m = line.trim().match(/^([A-Z_][A-Z0-9_]*)=(.*)$/)
    if (m && !process.env[m[1]]) {
      process.env[m[1]] = m[2].replace(/^(['"])(.*)\1$/, '$2')
    }
  }
}

export function env(name: string, required = true): string {
  const v = process.env[name]
  if (!v && required) {
    throw new CliError(
      `Error: environment variable ${name} is not set.\nSet HULY_URL, HULY_TOKEN, HULY_WORKSPACE, and HULY_EMAIL before running.`
    )
  }
  return v ?? ''
}
