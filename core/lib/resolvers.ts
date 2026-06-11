import { C } from './constants.js'
import { die } from './output.js'
import { env } from './env.js'

export async function resolveProject(client: any, id: string): Promise<any> {
  const projects = await client.findAll(C.Project, {}, { limit: 200 })
  const proj = projects.find((p: any) => p.identifier === id || p._id === id)
  if (!proj) die(`Project not found: ${id}. Run 'huly.ts projects' to list available projects.`)
  return proj
}

export async function resolveIssue(client: any, id: string): Promise<any> {
  let issue: any = await client.findOne(C.Issue, { identifier: id } as any)
  if (!issue) issue = await client.findOne(C.Issue, { _id: id as any })
  if (!issue) die(`Issue not found: ${id}`)
  return issue
}

export async function resolveMilestone(client: any, projectId: string, labelOrId: string): Promise<any> {
  const milestones = await client.findAll(C.Milestone, { space: projectId } as any, { limit: 200 })
  const m = milestones.find((x: any) => x._id === labelOrId || x.label === labelOrId)
  if (!m) die(`Milestone not found: ${labelOrId}`)
  return m
}

export async function resolveComponent(client: any, projectId: string, labelOrId: string): Promise<any> {
  const components = await client.findAll(C.Component, { space: projectId } as any, { limit: 200 })
  const c = components.find((x: any) => x._id === labelOrId || x.label === labelOrId)
  if (!c) die(`Component not found: ${labelOrId}`)
  return c
}

export async function resolveAssignee(client: any, emailOrName: string): Promise<string> {
  if (!emailOrName || emailOrName === 'null') return emailOrName
  const myEmail = env('HULY_EMAIL', false)
  if (emailOrName === 'me' && myEmail) {
    return resolveAssignee(client, myEmail)
  }
  const members = await client.findAll(C.Member, {}, { limit: 200 })
  const m = members.find((x: any) =>
    x.primarySocialId === emailOrName ||
    (x.channels ?? []).some((ch: any) => ch.value === emailOrName) ||
    x.name?.toLowerCase().includes(emailOrName.toLowerCase())
  )
  if (!m) die(`Member not found: ${emailOrName}. Run 'members' to list all members.`)
  return m.primarySocialId
}

export async function resolveLabel(client: any, titleOrId: string): Promise<any> {
  const labels = await client.findAll(C.TagElement, {}, { limit: 200 })
  const label = labels.find((l: any) => l._id === titleOrId || l.title === titleOrId)
  if (!label) die(`Label not found: ${titleOrId}. Run 'labels' to list available labels.`)
  return label
}

export async function resolveTeamspace(client: any, nameOrId: string): Promise<any> {
  const teamspaces = await client.findAll(C.Teamspace, {}, { limit: 200 })
  const ts = teamspaces.find((t: any) => t._id === nameOrId || t.name === nameOrId)
  if (!ts) die(`Teamspace not found: ${nameOrId}. Run 'teamspaces' to list available teamspaces.`)
  return ts
}

export async function resolveDocument(client: any, teamspaceId: string, titleOrId: string): Promise<any> {
  const docs = await client.findAll(C.Document, { space: teamspaceId } as any, { limit: 200 })
  const doc = docs.find((d: any) => d._id === titleOrId || d.title === titleOrId)
  if (!doc) die(`Document not found: ${titleOrId}. Run 'documents TEAMSPACE' to list available documents.`)
  return doc
}
