import { getClient } from '../lib/client.js'
import { C } from '../lib/constants.js'
import { out } from '../lib/output.js'

export async function cmdDirectMessages(_flags: Record<string, string | boolean>): Promise<void> {
  const client = await getClient()
  const dms = await client.findAll(C.DirectMessage, {}, { limit: 100 })
  out(dms)
}
