import { getClient, getOpsClient, getWorkspaceInfo } from '../lib/client.js'
import { C } from '../lib/constants.js'
import { die, out } from '../lib/output.js'
import { resolveTeamspace, resolveDocument, resolveIssue } from '../lib/resolvers.js'
import { collabGetClient, markdownToMarkup } from '../lib/hcengineering.js'

// ---------------------------------------------------------------------------
// Teamspaces
// ---------------------------------------------------------------------------

export async function cmdTeamspaces(flags: Record<string, string | boolean>): Promise<void> {
  const client = await getClient()
  const limit = flags['limit'] ? parseInt(flags['limit'] as string) : 50
  const teamspaces = await client.findAll(C.Teamspace, {}, { limit })
  out(teamspaces.map((t: any) => ({
    _id: t._id,
    name: t.name,
    description: t.description,
    archived: t.archived,
    members: t.members,
  })))
}

export async function cmdGetTeamspace(positional: string[], _flags: Record<string, string | boolean>): Promise<void> {
  const id = positional[0]
  if (!id) die('get-teamspace TEAMSPACE')
  const client = await getClient()
  const ts = await resolveTeamspace(client, id)
  out(ts)
}

export async function cmdCreateTeamspace(positional: string[], flags: Record<string, string | boolean>): Promise<void> {
  const name = positional[0] ?? (flags['name'] as string)
  if (!name) die('create-teamspace NAME [--description D] [--private]')
  const client = await getClient()
  // Idempotent by name
  const existing = await client.findAll(C.Teamspace, { name } as any, { limit: 1 })
  if (existing.length > 0) {
    out({ created: false, _id: existing[0]._id, name, message: 'Teamspace already exists' })
    return
  }
  const account = await client.getAccount()
  const ops = await getOpsClient()
  const attrs: any = {
    name,
    description: (flags['description'] as string) ?? '',
    private: Boolean(flags['private']),
    members: [account.uuid],
    owners: [account.uuid],
    archived: false,
  }
  const id = await ops.createDoc(C.Teamspace, 'core:space:Space' as any, attrs)
  out({ created: true, name, _id: id })
}

export async function cmdUpdateTeamspace(positional: string[], flags: Record<string, string | boolean>): Promise<void> {
  const id = positional[0]
  if (!id) die('update-teamspace TEAMSPACE [--name N] [--description D] [--archived]')
  const client = await getClient()
  const ts = await resolveTeamspace(client, id)
  const ops = await getOpsClient()
  const changes: any = {}
  if (flags['name']) changes.name = flags['name']
  if (flags['description'] !== undefined) changes.description = flags['description']
  if (flags['archived'] !== undefined) changes.archived = true
  if (Object.keys(changes).length === 0) die('update-teamspace: no fields specified (--name, --description, --archived)')
  await ops.updateDoc(C.Teamspace, ts.space ?? 'document:space:Documents' as any, ts._id, changes)
  out({ updated: true, name: ts.name })
}

export async function cmdDeleteTeamspace(positional: string[], flags: Record<string, string | boolean>): Promise<void> {
  const id = positional[0]
  if (!id) die('delete-teamspace TEAMSPACE --yes')
  if (!flags['yes']) die('delete-teamspace: pass --yes to confirm.')
  const client = await getClient()
  const ts = await resolveTeamspace(client, id)
  const ops = await getOpsClient()
  await ops.removeDoc(C.Teamspace, 'core:space:Space' as any, ts._id)
  out({ deleted: true, name: ts.name })
}

// ---------------------------------------------------------------------------
// Documents
// ---------------------------------------------------------------------------

export async function cmdDocuments(positional: string[], flags: Record<string, string | boolean>): Promise<void> {
  const teamspaceId = positional[0] ?? (flags['teamspace'] as string)
  if (!teamspaceId) die('documents TEAMSPACE_ID')
  const client = await getClient()
  const limit = flags['limit'] ? parseInt(flags['limit'] as string) : 50
  const docs = await client.findAll(C.Document, { space: teamspaceId as any }, { limit })
  out(docs.map((d: any) => ({
    _id: d._id,
    title: d.title,
    description: d.description,
    modifiedOn: d.modifiedOn,
  })))
}

export async function cmdGetDocument(positional: string[], _flags: Record<string, string | boolean>): Promise<void> {
  const teamspaceId = positional[0]
  const docId = positional[1]
  if (!teamspaceId || !docId) die('get-document TEAMSPACE DOCUMENT')
  const client = await getClient()
  const ts = await resolveTeamspace(client, teamspaceId)
  const doc = await resolveDocument(client, ts._id, docId)
  // Try to fetch markdown content via collaborator
  let content: string | null = null
  try {
    const { info, config } = await getWorkspaceInfo()
    const collab = collabGetClient(info.workspaceId, info.token, config.COLLABORATOR_URL)
    const docRef = { objectClass: C.Document, objectId: doc._id, objectAttr: 'description' }
    const markup = await collab.getMarkup(docRef)
    if (markup) content = typeof markup === 'string' ? markup : JSON.stringify(markup)
  } catch { /* content stays null */ }
  out({ ...doc, content })
}

export async function cmdCreateDocument(positional: string[], flags: Record<string, string | boolean>): Promise<void> {
  const teamspaceId = positional[0]
  const title = positional.slice(1).join(' ') || (flags['title'] as string)
  if (!teamspaceId || !title) die('create-document TEAMSPACE TITLE [--content MARKDOWN] [--parent PARENT_ID]')
  const client = await getClient()
  const ts = await resolveTeamspace(client, teamspaceId)
  const ops = await getOpsClient()
  const attrs: any = {
    title,
    attachments: 0,
    children: 0,
    embeddings: 0,
    comments: 0,
  }
  if (flags['parent']) attrs.attachedTo = flags['parent']
  const docId = await ops.createDoc(C.Document, ts._id, attrs)
  // Set content if provided
  if (flags['content']) {
    const { info, config } = await getWorkspaceInfo()
    const collab = collabGetClient(info.workspaceId, info.token, config.COLLABORATOR_URL)
    const pmJson = markdownToMarkup(flags['content'] as string)
    const docRef = { objectClass: C.Document, objectId: docId, objectAttr: 'description' }
    const blobRef = await collab.createMarkup(docRef, JSON.stringify(pmJson))
    await ops.updateDoc(C.Document, ts._id, docId, { description: blobRef })
  }
  out({ created: true, title, _id: docId })
}

export async function cmdEditDocument(positional: string[], flags: Record<string, string | boolean>): Promise<void> {
  const teamspaceId = positional[0]
  const docId = positional[1]
  if (!teamspaceId || !docId) die('edit-document TEAMSPACE DOCUMENT [--content MD | --old TEXT --new TEXT] [--title T]')
  const client = await getClient()
  const ts = await resolveTeamspace(client, teamspaceId)
  const doc = await resolveDocument(client, ts._id, docId)
  const ops = await getOpsClient()

  if (flags['title']) {
    await ops.updateDoc(C.Document, ts._id, doc._id, { title: flags['title'] })
  }

  if (flags['content']) {
    const { info, config } = await getWorkspaceInfo()
    const collab = collabGetClient(info.workspaceId, info.token, config.COLLABORATOR_URL)
    const pmJson = markdownToMarkup(flags['content'] as string)
    const docRef = { objectClass: C.Document, objectId: doc._id, objectAttr: 'description' }
    if (doc.description) {
      await collab.updateMarkup(docRef, JSON.stringify(pmJson))
    } else {
      const blobRef = await collab.createMarkup(docRef, JSON.stringify(pmJson))
      await ops.updateDoc(C.Document, ts._id, doc._id, { description: blobRef })
    }
  } else if (flags['old'] !== undefined && flags['new'] !== undefined) {
    // Search-replace mode: fetch current, do substitution, push back
    const { info, config } = await getWorkspaceInfo()
    const collab = collabGetClient(info.workspaceId, info.token, config.COLLABORATOR_URL)
    const docRef = { objectClass: C.Document, objectId: doc._id, objectAttr: 'description' }
    let markup = await collab.getMarkup(docRef)
    if (!markup) die('Document has no content to edit.')
    const content = typeof markup === 'string' ? markup : JSON.stringify(markup)
    const oldText = flags['old'] as string
    const newText = flags['new'] as string
    const updated = flags['replace-all'] ? content.split(oldText).join(newText) : content.replace(oldText, newText)
    await collab.updateMarkup(docRef, updated)
  }

  out({ updated: true, title: doc.title })
}

export async function cmdDeleteDocument(positional: string[], flags: Record<string, string | boolean>): Promise<void> {
  const teamspaceId = positional[0]
  const docId = positional[1]
  if (!teamspaceId || !docId) die('delete-document TEAMSPACE DOCUMENT --yes')
  if (!flags['yes']) die('delete-document: pass --yes to confirm.')
  const client = await getClient()
  const ts = await resolveTeamspace(client, teamspaceId)
  const doc = await resolveDocument(client, ts._id, docId)
  const ops = await getOpsClient()
  await ops.removeDoc(C.Document, ts._id, doc._id)
  out({ deleted: true, title: doc.title })
}

// ---------------------------------------------------------------------------
// Document <-> Issue linking (uses generic Relation in tracker)
// ---------------------------------------------------------------------------

export async function cmdLinkDocumentToIssue(positional: string[], flags: Record<string, string | boolean>): Promise<void> {
  const teamspaceId = positional[0]
  const docId = positional[1]
  const issueId = positional[2] ?? (flags['issue'] as string)
  if (!teamspaceId || !docId || !issueId) die('link-document-to-issue TEAMSPACE DOCUMENT ISSUE_IDENTIFIER')
  const client = await getClient()
  const ts = await resolveTeamspace(client, teamspaceId)
  const doc = await resolveDocument(client, ts._id, docId)
  const issue = await resolveIssue(client, issueId)
  const ops = await getOpsClient()
  // Check existing relation
  const existing = (issue.relations ?? []).find((r: any) => r.relatedTo === doc._id)
  if (existing) {
    out({ linked: false, message: 'Already linked', identifier: issue.identifier, document: doc.title })
    return
  }
  const rel = {
    _id: (Math.random().toString(36).slice(2) + Date.now().toString(36)) as any,
    _class: 'tracker:relation:RelatesTo' as any,
    attachedTo: issue._id,
    attachedToClass: C.Issue,
    collection: 'relations',
    relatedTo: doc._id,
    relatedToClass: C.Document,
  }
  const relations = [...(issue.relations ?? []), rel]
  await ops.updateDoc(C.Issue, issue.space, issue._id, { relations })
  out({ linked: true, identifier: issue.identifier, document: doc.title })
}

export async function cmdUnlinkDocumentFromIssue(positional: string[], flags: Record<string, string | boolean>): Promise<void> {
  const teamspaceId = positional[0]
  const docId = positional[1]
  const issueId = positional[2] ?? (flags['issue'] as string)
  if (!teamspaceId || !docId || !issueId) die('unlink-document-from-issue TEAMSPACE DOCUMENT ISSUE_IDENTIFIER')
  const client = await getClient()
  const ts = await resolveTeamspace(client, teamspaceId)
  const doc = await resolveDocument(client, ts._id, docId)
  const issue = await resolveIssue(client, issueId)
  const ops = await getOpsClient()
  const relations = (issue.relations ?? []).filter((r: any) => r.relatedTo !== doc._id)
  await ops.updateDoc(C.Issue, issue.space, issue._id, { relations })
  out({ unlinked: true, identifier: issue.identifier, document: doc.title })
}

export async function cmdListInlineComments(positional: string[], flags: Record<string, string | boolean>): Promise<void> {
  const teamspaceId = positional[0]
  const docId = positional[1]
  if (!teamspaceId || !docId) die('list-inline-comments TEAMSPACE DOCUMENT [--limit N]')
  const client = await getClient()
  const ts = await resolveTeamspace(client, teamspaceId)
  const doc = await resolveDocument(client, ts._id, docId)
  const limit = flags['limit'] ? parseInt(flags['limit'] as string) : 100
  // Try doc-specific inline comments first, fall back to generic ChatMessage on doc
  let comments: any[] = []
  try {
    comments = await client.findAll(C.InlineComment, { attachedTo: doc._id } as any, { limit, sort: { createdOn: 1 } as any })
  } catch { /* class may not exist */ }
  if (comments.length === 0) {
    comments = await client.findAll(C.ChatMessage, { attachedTo: doc._id } as any, { limit, sort: { createdOn: 1 } as any })
  }
  out(comments)
}
