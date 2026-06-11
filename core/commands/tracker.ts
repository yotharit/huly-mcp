import { getClient, getOpsClient } from '../lib/client.js'
import { C } from '../lib/constants.js'
import { die, out } from '../lib/output.js'
import { resolveProject, resolveIssue, resolveMilestone, resolveComponent, resolveAssignee } from '../lib/resolvers.js'
import { setDescription } from '../lib/markup.js'
import { PRIORITY_MAP, genId } from '../lib/tx.js'

// ---------------------------------------------------------------------------
// Projects
// ---------------------------------------------------------------------------

export async function cmdProjects(flags: Record<string, string | boolean>): Promise<void> {
  const client = await getClient()
  const limit = flags['limit'] ? parseInt(flags['limit'] as string) : 50
  const projects = await client.findAll(C.Project, {}, { limit })
  out(projects.map((p: any) => ({
    _id: p._id,
    name: p.name,
    identifier: p.identifier,
    description: p.description,
    archived: p.archived,
  })))
}

export async function cmdGetProject(positional: string[], _flags: Record<string, string | boolean>): Promise<void> {
  const id = positional[0]
  if (!id) die('get-project PROJECT')
  const client = await getClient()
  const proj = await resolveProject(client, id)
  // Also fetch statuses
  let statuses = await client.findAll('tracker:class:IssueStatus' as any, { space: proj._id } as any, { limit: 100 })
  if (statuses.length === 0) {
    statuses = await client.findAll('task:class:TaskType' as any, { space: proj._id } as any, { limit: 100 })
  }
  out({ ...proj, statuses })
}

export async function cmdCreateProject(positional: string[], flags: Record<string, string | boolean>): Promise<void> {
  const name = positional[0] ?? (flags['name'] as string)
  const identifier = flags['identifier'] as string | undefined
  if (!name) die('create-project NAME --identifier ID [--description D] [--private]')
  if (!identifier) die('create-project: --identifier is required (1-5 uppercase letters, e.g. PROJ)')
  if (!/^[A-Z][A-Z0-9_]{0,4}$/.test(identifier)) die('--identifier must match ^[A-Z][A-Z0-9_]{0,4}$')

  const ops = await getOpsClient()
  const client = await getClient()
  const account = await client.getAccount()

  // Check for existing project with same identifier
  const existing = await ops.findAll(C.Project, { identifier } as any, { limit: 1 })
  if (existing.length > 0) {
    out({ created: false, identifier, _id: existing[0]._id, message: 'Project already exists' })
    return
  }

  const attrs: any = {
    name,
    identifier,
    description: (flags['description'] as string) ?? '',
    private: Boolean(flags['private']),
    members: [account.uuid],
    owners: [account.uuid],
    archived: false,
    isDeleted: false,
    type: 'tracker:ids:ClassingProjectType' as any,
    autoJoin: false,
    defaultTimeReportDay: 'PreviousWorkDay',
  }

  const newId = genId()
  await ops.createDoc(C.Project, 'core:space:Space' as any, attrs, newId)
  out({ created: true, identifier, _id: newId })
}

export async function cmdUpdateProject(positional: string[], flags: Record<string, string | boolean>): Promise<void> {
  const id = positional[0]
  if (!id) die('update-project PROJECT [--name N] [--description D]')
  const client = await getClient()
  const proj = await resolveProject(client, id)
  const ops = await getOpsClient()
  const changes: any = {}
  if (flags['name']) changes.name = flags['name']
  if (flags['description'] !== undefined) changes.description = flags['description'] === 'null' ? '' : flags['description']
  if (Object.keys(changes).length === 0) die('update-project: no fields specified (--name, --description)')
  await ops.updateDoc(C.Project, proj.space ?? 'tracker:space:Projects' as any, proj._id, changes)
  out({ updated: true, identifier: proj.identifier })
}

export async function cmdDeleteProject(positional: string[], flags: Record<string, string | boolean>): Promise<void> {
  const id = positional[0]
  if (!id) die('delete-project PROJECT --yes')
  if (!flags['yes']) die('delete-project: pass --yes to confirm. This permanently removes the project and orphans all its issues.')
  const client = await getClient()
  const proj = await resolveProject(client, id)
  const ops = await getOpsClient()
  await ops.removeDoc(C.Project, 'core:space:Space' as any, proj._id)
  out({ deleted: true, identifier: proj.identifier })
}

// ---------------------------------------------------------------------------
// Issues
// ---------------------------------------------------------------------------

export async function cmdIssues(positional: string[], flags: Record<string, string | boolean>): Promise<void> {
  const client = await getClient()
  const limit = flags['limit'] ? parseInt(flags['limit'] as string) : 50
  const query: Record<string, unknown> = {}

  if (positional[0] || flags['project']) {
    const identifier = (positional[0] ?? flags['project']) as string
    const proj = await resolveProject(client, identifier)
    query.space = proj._id
  }

  if (flags['status']) query['status'] = flags['status']
  if (flags['assignee']) query['assignee'] = flags['assignee']
  if (flags['priority']) query['priority'] = PRIORITY_MAP[(flags['priority'] as string).toLowerCase()] ?? parseInt(flags['priority'] as string)
  if (flags['top-level']) query['attachedToClass'] = C.Project
  if (flags['has-assignee']) query['assignee'] = { $ne: null }
  if (flags['has-due-date']) query['dueDate'] = { $ne: null }
  if (flags['title-search']) query['title'] = { $like: `%${flags['title-search']}%` }
  if (flags['parent']) {
    const parent = await resolveIssue(client, flags['parent'] as string)
    query['attachedTo'] = parent._id
    query['attachedToClass'] = C.Issue
  }

  const issues = await client.findAll(C.Issue, query, {
    limit,
    sort: { modifiedOn: -1 } as any,
  })

  out(issues.map((i: any) => ({
    _id: i._id,
    identifier: i.identifier,
    title: i.title,
    priority: i.priority,
    status: i.status,
    assignee: i.assignee,
    dueDate: i.dueDate,
    estimation: i.estimation,
    modifiedOn: i.modifiedOn,
  })))
}

export async function cmdIssue(positional: string[], flags: Record<string, string | boolean>): Promise<void> {
  const identifier = positional[0] ?? (flags['id'] as string)
  if (!identifier) die('issue requires an issue identifier, e.g. huly.ts issue PROJ-42')
  const client = await getClient()
  const issue = await resolveIssue(client, identifier)
  out(issue)
}

export async function cmdStatuses(positional: string[], _flags: Record<string, string | boolean>): Promise<void> {
  const projectId = positional[0]
  if (!projectId) die('statuses PROJECT')
  const client = await getClient()
  const proj = await resolveProject(client, projectId)
  let statuses = await client.findAll('tracker:class:IssueStatus' as any, { space: proj._id } as any, { limit: 100 })
  if (statuses.length === 0) {
    statuses = await client.findAll('task:class:TaskType' as any, { space: proj._id } as any, { limit: 100 })
  }
  out(statuses)
}

export async function cmdCreateIssue(positional: string[], flags: Record<string, string | boolean>): Promise<void> {
  const projectId = positional[0] ?? (flags['project'] as string)
  const title = positional.slice(1).join(' ') || (flags['title'] as string)
  if (!projectId) die('create-issue PROJECT TITLE [--description D] [--priority P] [--status ID] [--assignee ID] [--due-date MS] [--estimation MINUTES] [--milestone ID] [--component ID] [--parent IDENTIFIER]')
  if (!title) die('create-issue: title is required')

  const ops = await getOpsClient()
  const projects = await ops.findAll(C.Project, {})
  const proj = projects.find((p: any) => p.identifier === projectId || p._id === projectId)
  if (!proj) die(`Project not found: ${projectId}`)

  const last = await ops.findAll(C.Issue, { space: proj._id }, { sort: { number: -1 }, limit: 1 })
  const nextNumber = last.length > 0 ? ((last[0] as any).number ?? 0) + 1 : 1
  const identifier = `${proj.identifier}-${nextNumber}`

  const priority = flags['priority'] ? (PRIORITY_MAP[(flags['priority'] as string).toLowerCase()] ?? 3) : 3
  const attrs: any = {
    title, priority, number: nextNumber, identifier,
    rank: '0|z:', comments: 0, attachments: 0, relations: [],
    status: (flags['status'] as string) ?? '69f9ce2978817e3faedc4c17',
    kind: 'tracker:taskTypes:Issue' as any,
    estimation: 0,
  }
  if (flags['assignee']) attrs.assignee = flags['assignee']
  if (flags['due-date']) attrs.dueDate = parseInt(flags['due-date'] as string)
  if (flags['estimation']) attrs.estimation = parseFloat(flags['estimation'] as string)
  if (flags['milestone']) attrs.milestone = flags['milestone']
  if (flags['component']) attrs.component = flags['component']

  let attachedTo = proj._id
  let attachedToClass: any = C.Project
  let collection = 'issues'
  if (flags['parent']) {
    const parent = await ops.findOne(C.Issue, { identifier: flags['parent'] as string })
    if (!parent) die(`Parent issue not found: ${flags['parent']}`)
    attachedTo = parent._id
    attachedToClass = C.Issue
    collection = 'subIssues'
  }

  const id = await ops.addCollection(C.Issue, proj._id, attachedTo, attachedToClass, collection, attrs)
  if (flags['description']) await setDescription(C.Issue, id, proj._id, flags['description'] as string)
  out({ created: true, identifier, _id: id })
}

export async function cmdUpdateIssue(positional: string[], flags: Record<string, string | boolean>): Promise<void> {
  const id = positional[0] ?? (flags['identifier'] as string)
  if (!id) die('update-issue IDENTIFIER [--title T] [--description D] [--priority P] [--status ID] [--assignee ID|null] [--due-date MS|null] [--estimation N|null] [--milestone ID|null] [--component ID|null]')

  const client = await getClient()
  const issue = await resolveIssue(client, id)

  const changes: any = {}
  if (flags['title']) changes.title = flags['title']
  if (flags['priority']) changes.priority = PRIORITY_MAP[(flags['priority'] as string).toLowerCase()] ?? parseInt(flags['priority'] as string)
  if (flags['status']) changes.status = flags['status']
  if (flags['assignee'] !== undefined) changes.assignee = flags['assignee'] === 'null' ? null : flags['assignee']
  if (flags['due-date'] !== undefined) changes.dueDate = flags['due-date'] === 'null' ? null : parseInt(flags['due-date'] as string)
  if (flags['estimation'] !== undefined) changes.estimation = flags['estimation'] === 'null' ? null : parseFloat(flags['estimation'] as string)
  if (flags['milestone'] !== undefined) changes.milestone = flags['milestone'] === 'null' ? null : flags['milestone']
  if (flags['component'] !== undefined) changes.component = flags['component'] === 'null' ? null : flags['component']

  const hasDescription = flags['description'] !== undefined
  if (!hasDescription && Object.keys(changes).length === 0) die('update-issue: no fields specified.')

  const ops = await getOpsClient()
  if (Object.keys(changes).length > 0) await ops.updateDoc(C.Issue, issue.space, issue._id, changes)
  if (hasDescription) await setDescription(C.Issue, issue._id, issue.space, flags['description'] as string, issue.description as string | undefined)
  out({ updated: true, identifier: issue.identifier })
}

export async function cmdDeleteIssue(positional: string[], flags: Record<string, string | boolean>): Promise<void> {
  const id = positional[0] ?? (flags['identifier'] as string)
  if (!id) die('delete-issue IDENTIFIER [--yes]')
  if (!flags['yes'] && !flags['confirm']) die('delete-issue: pass --yes to confirm. This permanently removes the issue.')
  const client = await getClient()
  const issue = await resolveIssue(client, id)
  const ops = await getOpsClient()
  await ops.removeDoc(C.Issue, issue.space, issue._id)
  out({ deleted: true, identifier: issue.identifier })
}

export type IssueUpdateInput = {
  identifier: string
  title?: string
  description?: string
  priority?: string
  status?: string
  assignee?: string | null
  due_date?: number | null
  estimation?: number | null
  milestone?: string | null
  component?: string | null
}

export async function batchUpdateIssues(updates: IssueUpdateInput[]): Promise<any[]> {
  if (!Array.isArray(updates) || updates.length === 0) return []
  const client = await getClient()
  const ops = await getOpsClient()
  return Promise.all(updates.map(async (u) => {
    try {
      if (!u?.identifier) throw new Error('identifier is required')
      const issue = await resolveIssue(client, u.identifier)
      const changes: any = {}
      if (u.title !== undefined) changes.title = u.title
      if (u.priority !== undefined) changes.priority = PRIORITY_MAP[u.priority.toLowerCase()] ?? parseInt(u.priority)
      if (u.status !== undefined) changes.status = u.status
      if (u.assignee !== undefined) changes.assignee = u.assignee === null || u.assignee === 'null' ? null : u.assignee
      if (u.due_date !== undefined) changes.dueDate = u.due_date === null ? null : u.due_date
      if (u.estimation !== undefined) changes.estimation = u.estimation === null ? null : u.estimation
      if (u.milestone !== undefined) changes.milestone = u.milestone === null || u.milestone === 'null' ? null : u.milestone
      if (u.component !== undefined) changes.component = u.component === null || u.component === 'null' ? null : u.component
      const hasDescription = u.description !== undefined
      if (!hasDescription && Object.keys(changes).length === 0) {
        return { identifier: u.identifier, error: 'no fields specified' }
      }
      if (Object.keys(changes).length > 0) await ops.updateDoc(C.Issue, issue.space, issue._id, changes)
      if (hasDescription) await setDescription(C.Issue, issue._id, issue.space, u.description as string, issue.description as string | undefined)
      return { identifier: issue.identifier, updated: true }
    } catch (e: any) {
      return { identifier: u?.identifier, error: e?.message ?? String(e) }
    }
  }))
}

export type IssueCreateInput = {
  project: string
  title: string
  description?: string
  priority?: string
  status?: string
  assignee?: string
  estimation?: number
  milestone?: string
  component?: string
  parent?: string
  due_date?: number
}

export async function batchCreateIssues(creates: IssueCreateInput[]): Promise<any[]> {
  if (!Array.isArray(creates) || creates.length === 0) return []
  const ops = await getOpsClient()
  const allProjects = await ops.findAll(C.Project, {})
  const projectCache = new Map<string, any>()
  const results: any[] = []
  // Process strictly serially so the per-project number counter is always read fresh
  // from the latest committed state — no race with the previous create in the queue.
  for (const c of creates) {
    try {
      if (!c?.project) { results.push({ error: 'project is required' }); continue }
      if (!c?.title) { results.push({ error: 'title is required' }); continue }
      let proj = projectCache.get(c.project)
      if (!proj) {
        proj = allProjects.find((p: any) => p.identifier === c.project || p._id === c.project)
        if (!proj) { results.push({ error: `Project not found: ${c.project}` }); continue }
        projectCache.set(c.project, proj)
      }
      const last = await ops.findAll(C.Issue, { space: proj._id }, { sort: { number: -1 }, limit: 1 })
      const nextNumber = last.length > 0 ? ((last[0] as any).number ?? 0) + 1 : 1
      const identifier = `${proj.identifier}-${nextNumber}`
      const attrs: any = {
        title: c.title,
        priority: c.priority ? (PRIORITY_MAP[c.priority.toLowerCase()] ?? 3) : 3,
        number: nextNumber, identifier,
        rank: '0|z:', comments: 0, attachments: 0, relations: [],
        status: c.status ?? '69f9ce2978817e3faedc4c17',
        kind: 'tracker:taskTypes:Issue' as any,
        estimation: 0,
      }
      if (c.assignee) attrs.assignee = c.assignee
      if (c.due_date !== undefined) attrs.dueDate = c.due_date
      if (c.estimation !== undefined) attrs.estimation = c.estimation
      if (c.milestone) attrs.milestone = c.milestone
      if (c.component) attrs.component = c.component
      let attachedTo: any = proj._id
      let attachedToClass: any = C.Project
      let collection = 'issues'
      if (c.parent) {
        const parent = await ops.findOne(C.Issue, { identifier: c.parent })
        if (!parent) { results.push({ error: `Parent issue not found: ${c.parent}` }); continue }
        attachedTo = parent._id
        attachedToClass = C.Issue
        collection = 'subIssues'
      }
      const id = await ops.addCollection(C.Issue, proj._id, attachedTo, attachedToClass, collection, attrs)
      if (c.description) await setDescription(C.Issue, id, proj._id, c.description)
      results.push({ created: true, identifier, _id: id })
    } catch (e: any) {
      results.push({ error: e?.message ?? String(e) })
    }
  }
  return results
}

export async function batchDeleteIssues(identifiers: string[]): Promise<any[]> {
  if (!Array.isArray(identifiers) || identifiers.length === 0) return []
  const client = await getClient()
  const ops = await getOpsClient()
  return Promise.all(identifiers.map(async (id) => {
    try {
      const issue = await resolveIssue(client, id)
      await ops.removeDoc(C.Issue, issue.space, issue._id)
      return { identifier: issue.identifier, deleted: true }
    } catch (e: any) {
      return { identifier: id, error: e?.message ?? String(e) }
    }
  }))
}

export async function cmdMoveIssue(positional: string[], flags: Record<string, string | boolean>): Promise<void> {
  const id = positional[0]
  if (!id) die('move-issue IDENTIFIER [--parent PARENT_IDENTIFIER | --top-level]')
  const client = await getClient()
  const issue = await resolveIssue(client, id)
  const ops = await getOpsClient()

  if (flags['top-level']) {
    // Promote to top-level: set attachedTo = project, attachedToClass = Project
    const proj = await client.findOne(C.Project, { _id: issue.space } as any)
    if (!proj) die(`Could not find project for issue ${id}`)
    await ops.updateDoc(C.Issue, issue.space, issue._id, {
      attachedTo: issue.space,
      attachedToClass: C.Project,
      collection: 'issues',
    })
    out({ moved: true, identifier: issue.identifier, parent: null })
  } else if (flags['parent']) {
    const parent = await resolveIssue(client, flags['parent'] as string)
    await ops.updateDoc(C.Issue, issue.space, issue._id, {
      attachedTo: parent._id,
      attachedToClass: C.Issue,
      collection: 'subIssues',
    })
    out({ moved: true, identifier: issue.identifier, parent: parent.identifier })
  } else {
    die('move-issue: specify --parent IDENTIFIER or --top-level')
  }
}

export async function cmdSetMilestone(positional: string[], _flags: Record<string, string | boolean>): Promise<void> {
  const issueId = positional[0]
  const milestoneId = positional[1]
  if (!issueId) die('set-milestone IDENTIFIER MILESTONE_ID_OR_LABEL (or "null" to clear)')
  const client = await getClient()
  const issue = await resolveIssue(client, issueId)
  const ops = await getOpsClient()
  let milestone: string | null = null
  if (milestoneId && milestoneId !== 'null') {
    const m = await resolveMilestone(client, issue.space, milestoneId)
    milestone = m._id
  }
  await ops.updateDoc(C.Issue, issue.space, issue._id, { milestone })
  out({ updated: true, identifier: issue.identifier, milestone })
}

export async function cmdSetComponent(positional: string[], _flags: Record<string, string | boolean>): Promise<void> {
  const issueId = positional[0]
  const componentId = positional[1]
  if (!issueId) die('set-component IDENTIFIER COMPONENT_ID_OR_LABEL (or "null" to clear)')
  const client = await getClient()
  const issue = await resolveIssue(client, issueId)
  const ops = await getOpsClient()
  let component: string | null = null
  if (componentId && componentId !== 'null') {
    const c = await resolveComponent(client, issue.space, componentId)
    component = c._id
  }
  await ops.updateDoc(C.Issue, issue.space, issue._id, { component })
  out({ updated: true, identifier: issue.identifier, component })
}

// ---------------------------------------------------------------------------
// Relations
// ---------------------------------------------------------------------------

const RELATION_TYPE_MAP: Record<string, string> = {
  'blocks': 'tracker:relation:Blocks',
  'is-blocked-by': 'tracker:relation:IsBlockedBy',
  'relates-to': 'tracker:relation:RelatesTo',
}

export async function cmdListRelations(positional: string[], _flags: Record<string, string | boolean>): Promise<void> {
  const id = positional[0]
  if (!id) die('list-relations IDENTIFIER')
  const client = await getClient()
  const issue = await resolveIssue(client, id)
  out({ relations: issue.relations ?? [], identifier: issue.identifier })
}

export async function cmdAddRelation(positional: string[], flags: Record<string, string | boolean>): Promise<void> {
  const id = positional[0]
  const targetId = positional[1] ?? (flags['target'] as string)
  const relationType = flags['type'] as string
  if (!id || !targetId) die('add-relation IDENTIFIER TARGET --type blocks|is-blocked-by|relates-to')
  if (!relationType || !RELATION_TYPE_MAP[relationType]) die(`--type must be one of: ${Object.keys(RELATION_TYPE_MAP).join(', ')}`)
  const client = await getClient()
  const issue = await resolveIssue(client, id)
  const target = await resolveIssue(client, targetId)
  const ops = await getOpsClient()
  const account = await client.getAccount()

  const rel = { _id: genId() as any, _class: RELATION_TYPE_MAP[relationType] as any, attachedTo: issue._id, attachedToClass: C.Issue, collection: 'relations', relatedTo: target._id, relatedToClass: C.Issue }
  const relations = [...(issue.relations ?? []), rel]
  await ops.updateDoc(C.Issue, issue.space, issue._id, { relations })
  void account
  out({ added: true, identifier: issue.identifier, type: relationType, target: target.identifier })
}

export async function cmdRemoveRelation(positional: string[], flags: Record<string, string | boolean>): Promise<void> {
  const id = positional[0]
  const targetId = positional[1] ?? (flags['target'] as string)
  const relationType = flags['type'] as string
  if (!id || !targetId) die('remove-relation IDENTIFIER TARGET --type blocks|is-blocked-by|relates-to')
  if (!relationType || !RELATION_TYPE_MAP[relationType]) die(`--type must be one of: ${Object.keys(RELATION_TYPE_MAP).join(', ')}`)
  const client = await getClient()
  const issue = await resolveIssue(client, id)
  const target = await resolveIssue(client, targetId)
  const ops = await getOpsClient()
  const relations = (issue.relations ?? []).filter((r: any) =>
    !(r._class === RELATION_TYPE_MAP[relationType] && r.relatedTo === target._id)
  )
  await ops.updateDoc(C.Issue, issue.space, issue._id, { relations })
  out({ removed: true, identifier: issue.identifier, type: relationType, target: target.identifier })
}

// ---------------------------------------------------------------------------
// Templates
// ---------------------------------------------------------------------------

export async function cmdTemplates(positional: string[], _flags: Record<string, string | boolean>): Promise<void> {
  const identifier = positional[0]
  if (!identifier) die('templates PROJECT')
  const client = await getClient()
  const proj = await resolveProject(client, identifier)
  const templates = await client.findAll(C.IssueTemplate, { space: proj._id } as any, { limit: 200 })
  out(templates.map((t: any) => ({
    _id: t._id,
    title: t.title,
    priority: t.priority,
    description: t.description,
    modifiedOn: t.modifiedOn,
  })))
}

// ---------------------------------------------------------------------------
// Project type / Task types / Issue statuses
// ---------------------------------------------------------------------------

export async function cmdGetProjectType(positional: string[], _flags: Record<string, string | boolean>): Promise<void> {
  const id = positional[0]
  if (!id) die('get-project-type PROJECT')
  const client = await getClient()
  const proj = await resolveProject(client, id)
  const type = await client.findOne(C.ProjectType, { _id: proj.type } as any)
  out({ project: proj.identifier, type })
}

export async function cmdListTaskTypes(positional: string[], _flags: Record<string, string | boolean>): Promise<void> {
  const id = positional[0]
  if (!id) die('list-task-types PROJECT')
  const client = await getClient()
  const proj = await resolveProject(client, id)
  const taskTypes = await client.findAll(C.TaskType, { space: proj._id } as any, { limit: 100 })
  out(taskTypes)
}

export async function cmdCreateTaskType(positional: string[], flags: Record<string, string | boolean>): Promise<void> {
  const id = positional[0]
  const name = positional[1] ?? (flags['name'] as string)
  if (!id || !name) die('create-task-type PROJECT NAME [--description D] [--icon ICON] [--color N]')
  const client = await getClient()
  const proj = await resolveProject(client, id)
  const ops = await getOpsClient()
  const attrs: any = {
    name,
    description: (flags['description'] as string) ?? '',
    icon: (flags['icon'] as string) ?? '',
    color: flags['color'] ? parseInt(flags['color'] as string) : 0,
    ofClass: C.Issue,
    targetClass: C.Issue,
    kind: 'task',
    statuses: [],
    allowedAsChildOf: [],
  }
  const newId = await ops.createDoc(C.TaskType, proj._id, attrs)
  out({ created: true, name, _id: newId })
}

const STATUS_CATEGORY_MAP: Record<string, string> = {
  backlog: 'tracker:statusCategory:Backlog',
  unstarted: 'tracker:statusCategory:Unstarted',
  started: 'tracker:statusCategory:Started',
  completed: 'tracker:statusCategory:Completed',
  cancelled: 'tracker:statusCategory:Cancelled',
}

export async function cmdCreateIssueStatus(positional: string[], flags: Record<string, string | boolean>): Promise<void> {
  const projectId = positional[0]
  const name = positional[1] ?? (flags['name'] as string)
  const category = (flags['category'] as string) ?? 'unstarted'
  if (!projectId || !name) die('create-issue-status PROJECT NAME [--category backlog|unstarted|started|completed|cancelled] [--description D] [--color N]')
  const categoryRef = STATUS_CATEGORY_MAP[category.toLowerCase()] ?? STATUS_CATEGORY_MAP['unstarted']
  const client = await getClient()
  const proj = await resolveProject(client, projectId)
  const existing = await client.findAll('tracker:class:IssueStatus' as any, { space: proj._id, name } as any, { limit: 1 })
  if (existing.length > 0) {
    out({ created: false, _id: existing[0]._id, name, message: 'Status already exists' })
    return
  }
  const ops = await getOpsClient()
  const attrs: any = {
    name,
    description: (flags['description'] as string) ?? '',
    color: flags['color'] ? parseInt(flags['color'] as string) : 0,
    category: categoryRef,
    rank: '0|z:',
    ofAttribute: 'tracker:attribute:IssueStatus' as any,
  }
  const newId = await ops.createDoc('tracker:class:IssueStatus' as any, proj._id, attrs)
  out({ created: true, name, _id: newId })
}
