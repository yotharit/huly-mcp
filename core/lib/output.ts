export class CliError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'CliError'
  }
}

export function die(msg: string): never {
  throw new CliError(msg)
}

let __capturing = false
let __captured: unknown = null

/** Switch output to capture mode — returns captured value and resets. */
export function captureStart(): void { __capturing = true; __captured = null }
export function captureEnd(): unknown { __capturing = false; const v = __captured; __captured = null; return v }

export function out(data: unknown): void {
  if (__capturing) { __captured = data; return }
  console.log(JSON.stringify(data, null, 2))
}

export function parseJsonArg(raw: string | undefined, flag: string): Record<string, unknown> {
  if (!raw) return {}
  try { return JSON.parse(raw) }
  catch { die(`Invalid JSON for ${flag}: ${raw}`) }
}
