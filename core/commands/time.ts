import { readFileSync, writeFileSync, existsSync, unlinkSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { getClient, getOpsClient } from '../lib/client.js'
import { C } from '../lib/constants.js'
import { die, out } from '../lib/output.js'
import { resolveIssue } from '../lib/resolvers.js'

const __skillDir = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const __timerPath = join(__skillDir, '.timer.json')

export async function cmdTimeReport(positional: string[], flags: Record<string, string | boolean>): Promise<void> {
  const identifier = positional[0] ?? (flags['project'] as string)
  const client = await getClient()
  const query: Record<string, unknown> = {}
  if (identifier) {
    const projects = await client.findAll(C.Project, {}, { limit: 200 })
    const proj = projects.find((p: any) => p.identifier === identifier || p._id === identifier) as any
    if (!proj) die(`Project not found: ${identifier}`)
    query.space = proj._id
  }
  if (flags['from']) query['date'] = { $gte: parseInt(flags['from'] as string) }
  if (flags['to']) {
    query['date'] = { ...(query['date'] as object ?? {}), $lte: parseInt(flags['to'] as string) }
  }
  const reports = await client.findAll(C.TimeSpendReport, query, { limit: 200 })
  out(reports)
}

export async function cmdGetTimeReport(positional: string[], _flags: Record<string, string | boolean>): Promise<void> {
  const id = positional[0]
  if (!id) die('get-time-report IDENTIFIER')
  const client = await getClient()
  const issue = await resolveIssue(client, id)
  const reports = await client.findAll(C.TimeSpendReport, { attachedTo: issue._id } as any, { limit: 200 })
  const total = reports.reduce((sum: number, r: any) => sum + (r.value ?? 0), 0)
  out({
    identifier: issue.identifier,
    estimation: issue.estimation ?? 0,
    totalLogged: total,
    remaining: Math.max(0, (issue.estimation ?? 0) - total),
    entries: reports.map((r: any) => ({
      _id: r._id,
      value: r.value,
      description: r.description,
      date: r.date,
      createdBy: r.createdBy,
    })),
  })
}

export async function cmdGetDetailedTimeReport(positional: string[], flags: Record<string, string | boolean>): Promise<void> {
  const identifier = positional[0] ?? (flags['project'] as string)
  const client = await getClient()
  const query: Record<string, unknown> = {}
  let projId: string | undefined
  if (identifier) {
    const projects = await client.findAll(C.Project, {}, { limit: 200 })
    const proj = projects.find((p: any) => p.identifier === identifier || p._id === identifier) as any
    if (!proj) die(`Project not found: ${identifier}`)
    query.space = proj._id
    projId = proj._id
  }
  if (flags['from']) query['date'] = { $gte: parseInt(flags['from'] as string) }
  if (flags['to']) {
    query['date'] = { ...(query['date'] as object ?? {}), $lte: parseInt(flags['to'] as string) }
  }
  if (flags['assignee']) query['createdBy'] = flags['assignee']

  const reports = await client.findAll(C.TimeSpendReport, query, { limit: 500 })

  // Group by issue + by assignee
  const issueMap = new Map<string, any[]>()
  const assigneeMap = new Map<string, { total: number; entries: number }>()
  let total = 0
  for (const r of reports as any[]) {
    total += r.value ?? 0
    if (!issueMap.has(r.attachedTo)) issueMap.set(r.attachedTo, [])
    issueMap.get(r.attachedTo)!.push(r)
    const a = r.createdBy ?? 'unknown'
    const cur = assigneeMap.get(a) ?? { total: 0, entries: 0 }
    cur.total += r.value ?? 0
    cur.entries += 1
    assigneeMap.set(a, cur)
  }

  // Resolve issue identifiers for each grouping
  const issueIds = [...issueMap.keys()]
  const issues = issueIds.length > 0
    ? await client.findAll(C.Issue, { _id: { $in: issueIds } } as any, { limit: 500 })
    : []
  const idToIssue = new Map((issues as any[]).map((i) => [i._id, i]))

  const byIssue = [...issueMap.entries()].map(([id, entries]) => {
    const issue: any = idToIssue.get(id)
    return {
      issueId: id,
      identifier: issue?.identifier,
      title: issue?.title,
      total: entries.reduce((s, e: any) => s + (e.value ?? 0), 0),
      entries: entries.length,
    }
  })

  const byAssignee = [...assigneeMap.entries()].map(([assignee, v]) => ({ assignee, total: v.total, entries: v.entries }))

  out({
    project: projId,
    total,
    entries: reports.length,
    byIssue,
    byAssignee,
    reports,
  })
}

export async function cmdLogTime(positional: string[], flags: Record<string, string | boolean>): Promise<void> {
  const id = positional[0] ?? (flags['issue'] as string)
  const minutes = positional[1] ? parseFloat(positional[1]) : flags['minutes'] ? parseFloat(flags['minutes'] as string) : undefined
  if (!id || minutes === undefined) die('log-time IDENTIFIER MINUTES [--description D]')
  const client = await getClient()
  const issue = await resolveIssue(client, id)
  const ops = await getOpsClient()
  const reportId = await ops.addCollection(C.TimeSpendReport, issue.space, issue._id, C.Issue, 'reports', { value: minutes, date: Date.now(), description: (flags['description'] as string) ?? '' })
  out({ logged: true, identifier: issue.identifier, minutes, _id: reportId })
}

export async function cmdStartTimer(positional: string[], _flags: Record<string, string | boolean>): Promise<void> {
  const id = positional[0]
  if (!id) die('start-timer IDENTIFIER')
  const client = await getClient()
  const issue = await resolveIssue(client, id)
  const state = { identifier: issue.identifier, _id: issue._id, startedAt: Date.now() }
  writeFileSync(__timerPath, JSON.stringify(state, null, 2))
  out({ started: true, identifier: issue.identifier, startedAt: state.startedAt })
}

export async function cmdStopTimer(positional: string[], flags: Record<string, string | boolean>): Promise<void> {
  const id = positional[0]
  if (!existsSync(__timerPath)) die('No active timer. Run start-timer IDENTIFIER first.')
  const state = JSON.parse(readFileSync(__timerPath, 'utf8'))
  if (id && id !== state.identifier) die(`Active timer is for ${state.identifier}, not ${id}. Stop it first.`)
  const elapsed = Date.now() - state.startedAt
  const minutes = Math.round(elapsed / 60000)
  if (minutes < 1) die('Timer ran for less than 1 minute. Not logging.')
  unlinkSync(__timerPath)
  // Log the time
  const client = await getClient()
  const issue = await resolveIssue(client, state.identifier)
  const ops = await getOpsClient()
  const reportId = await ops.addCollection(C.TimeSpendReport, issue.space, issue._id, C.Issue, 'reports', { value: minutes, date: Date.now(), description: (flags['description'] as string) ?? '' })
  out({ stopped: true, identifier: issue.identifier, minutes, _id: reportId })
}
