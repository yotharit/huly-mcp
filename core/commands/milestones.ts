import { getClient, getOpsClient } from '../lib/client.js'
import { C } from '../lib/constants.js'
import { die, out } from '../lib/output.js'
import { resolveProject, resolveMilestone } from '../lib/resolvers.js'

const MILESTONE_STATUS_MAP: Record<string, number> = {
  planned: 0, 'in-progress': 1, completed: 2, canceled: 3,
}

export async function cmdMilestones(positional: string[], _flags: Record<string, string | boolean>): Promise<void> {
  const identifier = positional[0]
  if (!identifier) die('milestones PROJECT')
  const client = await getClient()
  const proj = await resolveProject(client, identifier)
  const milestones = await client.findAll(C.Milestone, { space: proj._id } as any, { limit: 200 })
  out(milestones)
}

export async function cmdGetMilestone(positional: string[], _flags: Record<string, string | boolean>): Promise<void> {
  const projectId = positional[0]
  const milestoneId = positional[1]
  if (!projectId || !milestoneId) die('get-milestone PROJECT MILESTONE')
  const client = await getClient()
  const proj = await resolveProject(client, projectId)
  const m = await resolveMilestone(client, proj._id, milestoneId)
  out(m)
}

export async function cmdCreateMilestone(positional: string[], flags: Record<string, string | boolean>): Promise<void> {
  const projectId = positional[0] ?? (flags['project'] as string)
  const label = positional[1] ?? (flags['label'] as string)
  const targetDate = flags['target-date'] ? parseInt(flags['target-date'] as string) : undefined
  if (!projectId || !label || !targetDate) die('create-milestone PROJECT LABEL --target-date <unix_ms> [--description D]')
  const client = await getClient()
  const proj = await resolveProject(client, projectId)
  const ops = await getOpsClient()
  const attrs: any = { label, targetDate, status: 0, capacity: 0 }
  if (flags['description']) attrs.description = flags['description'] as string
  const id = await ops.addCollection(C.Milestone, proj._id, proj._id, C.Project, 'milestones', attrs)
  out({ created: true, label, _id: id })
}

export async function cmdUpdateMilestone(positional: string[], flags: Record<string, string | boolean>): Promise<void> {
  const projectId = positional[0]
  const milestoneId = positional[1]
  if (!projectId || !milestoneId) die('update-milestone PROJECT MILESTONE [--label L] [--target-date MS] [--status planned|in-progress|completed|canceled] [--description D]')
  const client = await getClient()
  const proj = await resolveProject(client, projectId)
  const m = await resolveMilestone(client, proj._id, milestoneId)
  const ops = (await import('../lib/client.js')).getOpsClient()
  const changes: any = {}
  if (flags['label']) changes.label = flags['label']
  if (flags['target-date']) changes.targetDate = parseInt(flags['target-date'] as string)
  if (flags['description'] !== undefined) changes.description = flags['description']
  if (flags['status']) {
    const statusNum = MILESTONE_STATUS_MAP[(flags['status'] as string).toLowerCase()]
    if (statusNum === undefined) die(`--status must be one of: ${Object.keys(MILESTONE_STATUS_MAP).join(', ')}`)
    changes.status = statusNum
  }
  if (Object.keys(changes).length === 0) die('update-milestone: no fields specified')
  const opsClient = await ops
  await opsClient.updateDoc(C.Milestone, proj._id, m._id, changes)
  out({ updated: true, label: m.label })
}

export async function cmdDeleteMilestone(positional: string[], flags: Record<string, string | boolean>): Promise<void> {
  const projectId = positional[0]
  const milestoneId = positional[1]
  if (!projectId || !milestoneId) die('delete-milestone PROJECT MILESTONE --yes')
  if (!flags['yes']) die('delete-milestone: pass --yes to confirm.')
  const client = await getClient()
  const proj = await resolveProject(client, projectId)
  const m = await resolveMilestone(client, proj._id, milestoneId)
  const ops = await getOpsClient()
  await ops.removeDoc(C.Milestone, proj._id, m._id)
  out({ deleted: true, label: m.label })
}
