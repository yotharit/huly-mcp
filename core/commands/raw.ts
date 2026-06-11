import { getClient } from '../lib/client.js'
import { C } from '../lib/constants.js'
import { die, out, parseJsonArg } from '../lib/output.js'

export async function cmdInfo(): Promise<void> {
  const client = await getClient()
  const account = await client.getAccount()
  out({ account })
}

export async function cmdModel(): Promise<void> {
  const client = await getClient()
  const { hierarchy } = await client.getModel()
  const classes = (hierarchy as any).classifiers ? [...(hierarchy as any).classifiers.keys()] : []
  out({ classes: classes.sort() })
}

export async function cmdQuery(flags: Record<string, string | boolean>): Promise<void> {
  const _class = flags['class'] as string | undefined
  if (!_class) die('--class is required for query command')
  const query = parseJsonArg(flags['query'] as string | undefined, '--query')
  const options = parseJsonArg(flags['options'] as string | undefined, '--options')
  const limit = flags['limit'] ? parseInt(flags['limit'] as string) : 50
  const client = await getClient()
  const result = await client.findAll(_class as any, query, { ...options, limit })
  out(result)
}

export async function cmdSearch(positional: string[], flags: Record<string, string | boolean>): Promise<void> {
  const query = positional[0] ?? (flags['query'] as string)
  if (!query) die('search requires a query string: search "<text>"')
  const limit = flags['limit'] ? parseInt(flags['limit'] as string) : 20
  const client = await getClient()
  const result = await client.searchFulltext({ query }, { limit })
  out(result)
}

export async function cmdTx(flags: Record<string, string | boolean>): Promise<void> {
  const raw = flags['tx'] as string | undefined
  if (!raw) die('--tx <json> is required')
  const tx = parseJsonArg(raw, '--tx')
  const client = await getClient()
  const result = await client.tx(tx as any)
  out(result)
}

export async function cmdActivity(positional: string[], flags: Record<string, string | boolean>): Promise<void> {
  const objectId = positional[0] ?? (flags['object-id'] as string)
  const objectClass = (flags['object-class'] as string) ?? positional[1]
  if (!objectId) die('activity OBJECT_ID [OBJECT_CLASS] [--limit N]')
  const limit = flags['limit'] ? parseInt(flags['limit'] as string) : 100
  const client = await getClient()
  const query: Record<string, unknown> = { attachedTo: objectId }
  if (objectClass) query.attachedToClass = objectClass
  // Fetch from both ActivityMessage and DocUpdateMessage
  let activity: any[] = []
  try {
    activity = await client.findAll(C.DocUpdateMessage, query, { limit, sort: { createdOn: -1 } as any })
  } catch { /* fallback */ }
  if (activity.length === 0) {
    try {
      activity = await client.findAll(C.ActivityMessage, query, { limit, sort: { createdOn: -1 } as any })
    } catch { /* may not exist */ }
  }
  out(activity)
}
