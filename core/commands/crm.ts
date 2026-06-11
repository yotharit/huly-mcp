import { getClient } from '../lib/client.js'
import { C } from '../lib/constants.js'
import { die, out } from '../lib/output.js'

export async function cmdPersons(flags: Record<string, string | boolean>): Promise<void> {
  const client = await getClient()
  const limit = flags['limit'] ? parseInt(flags['limit'] as string) : 50
  const query: Record<string, unknown> = {}
  if (flags['name']) query['name'] = { $like: `%${flags['name']}%` }
  const persons = await client.findAll(C.Person, query, { limit })
  out(persons.map((p: any) => ({
    _id: p._id,
    name: p.name,
    city: p.city,
    email: (p.channels ?? []).find((c: any) => c.provider === 'contact:channelProvider:Email')?.value,
  })))
}

export async function cmdOrganizations(flags: Record<string, string | boolean>): Promise<void> {
  const client = await getClient()
  const limit = flags['limit'] ? parseInt(flags['limit'] as string) : 50
  const orgs = await client.findAll(C.Organization, {}, { limit })
  out(orgs.map((o: any) => ({
    _id: o._id,
    name: o.name,
    city: o.city,
    members: o.members,
  })))
}

export async function cmdMembers(_flags: Record<string, string | boolean>): Promise<void> {
  const client = await getClient()
  const members = await client.findAll(C.Member, {}, { limit: 200 })
  out(members)
}
