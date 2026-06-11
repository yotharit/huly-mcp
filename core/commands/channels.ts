import { getClient } from '../lib/client.js'
import { C } from '../lib/constants.js'
import { die, out } from '../lib/output.js'

export async function cmdChannels(flags: Record<string, string | boolean>): Promise<void> {
  const client = await getClient()
  const limit = flags['limit'] ? parseInt(flags['limit'] as string) : 50
  const channels = await client.findAll(C.Channel, {}, { limit })
  out(channels.map((c: any) => ({
    _id: c._id,
    name: c.name,
    description: c.description,
    isPrivate: c.isPrivate,
    archived: c.archived,
    members: c.members,
  })))
}

export async function cmdMessages(positional: string[], flags: Record<string, string | boolean>): Promise<void> {
  const channelId = positional[0] ?? (flags['channel'] as string)
  if (!channelId) die('messages requires a channel _id')
  const client = await getClient()
  const limit = flags['limit'] ? parseInt(flags['limit'] as string) : 50
  const messages = await client.findAll(C.ChatMessage, { attachedTo: channelId as any }, {
    limit,
    sort: { createdOn: -1 } as any,
  })
  out(messages)
}
