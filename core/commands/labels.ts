import { getClient, getOpsClient } from '../lib/client.js'
import { C } from '../lib/constants.js'
import { die, out } from '../lib/output.js'
import { resolveIssue, resolveLabel } from '../lib/resolvers.js'

export async function cmdLabels(flags: Record<string, string | boolean>): Promise<void> {
  const client = await getClient()
  const limit = flags['limit'] ? parseInt(flags['limit'] as string) : 50
  const query: Record<string, unknown> = {}
  if (flags['category']) query['category'] = flags['category']
  const labels = await client.findAll(C.TagElement, query, { limit })
  out(labels.map((l: any) => ({ _id: l._id, title: l.title, color: l.color, category: l.category })))
}

export async function cmdCreateLabel(positional: string[], flags: Record<string, string | boolean>): Promise<void> {
  const title = positional[0] ?? (flags['title'] as string)
  if (!title) die('create-label TITLE [--color 0-9] [--category CATEGORY_ID]')
  const client = await getClient()
  const existing = await client.findAll(C.TagElement, { title } as any, { limit: 1 })
  if (existing.length > 0) {
    out({ created: false, _id: existing[0]._id, title, message: 'Label already exists' })
    return
  }
  const ops = await getOpsClient()
  const attrs: any = { title, color: flags['color'] ? parseInt(flags['color'] as string) : 0, description: '' }
  if (flags['category']) attrs.category = flags['category']
  const id = await ops.createDoc(C.TagElement, 'tags:space:Tags' as any, attrs)
  out({ created: true, title, _id: id })
}

export async function cmdUpdateLabel(positional: string[], flags: Record<string, string | boolean>): Promise<void> {
  const labelId = positional[0] ?? (flags['label'] as string)
  if (!labelId) die('update-label LABEL [--title T] [--color 0-9]')
  const client = await getClient()
  const label = await resolveLabel(client, labelId)
  const ops = await getOpsClient()
  const changes: any = {}
  if (flags['title']) changes.title = flags['title']
  if (flags['color'] !== undefined) changes.color = parseInt(flags['color'] as string)
  if (Object.keys(changes).length === 0) die('update-label: no fields specified (--title, --color)')
  await ops.updateDoc(C.TagElement, label.space ?? 'tags:space:Tags' as any, label._id, changes)
  out({ updated: true, title: label.title })
}

export async function cmdDeleteLabel(positional: string[], flags: Record<string, string | boolean>): Promise<void> {
  const labelId = positional[0] ?? (flags['label'] as string)
  if (!labelId) die('delete-label LABEL --yes')
  if (!flags['yes']) die('delete-label: pass --yes to confirm. This does not remove label attachments on issues.')
  const client = await getClient()
  const label = await resolveLabel(client, labelId)
  const ops = await getOpsClient()
  await ops.removeDoc(C.TagElement, label.space ?? 'tags:space:Tags' as any, label._id)
  out({ deleted: true, title: label.title })
}

export async function cmdAddLabel(positional: string[], flags: Record<string, string | boolean>): Promise<void> {
  const issueId = positional[0]
  const labelTitle = positional[1] ?? (flags['label'] as string)
  if (!issueId || !labelTitle) die('add-label IDENTIFIER LABEL [--color 0-9]')
  const client = await getClient()
  const issue = await resolveIssue(client, issueId)
  const ops = await getOpsClient()
  // Find or create label
  let label = await client.findOne(C.TagElement, { title: labelTitle } as any)
  if (!label) {
    const attrs: any = { title: labelTitle, color: flags['color'] ? parseInt(flags['color'] as string) : 0, description: '' }
    const newId = await ops.createDoc(C.TagElement, 'tags:space:Tags' as any, attrs)
    label = { _id: newId, title: labelTitle, color: attrs.color } as any
  }
  const tagAttrs = { tag: label._id, title: label.title, color: (label as any).color ?? 0 }
  const refId = await ops.addCollection(C.TagReference, issue.space, issue._id, C.Issue, 'labels', tagAttrs)
  out({ added: true, identifier: issue.identifier, label: label.title, _id: refId })
}

export async function cmdRemoveLabel(positional: string[], flags: Record<string, string | boolean>): Promise<void> {
  const issueId = positional[0]
  const labelTitle = positional[1] ?? (flags['label'] as string)
  if (!issueId || !labelTitle) die('remove-label IDENTIFIER LABEL')
  const client = await getClient()
  const issue = await resolveIssue(client, issueId)
  const tagRefs = await client.findAll(C.TagReference, { attachedTo: issue._id } as any, { limit: 100 })
  const ref = tagRefs.find((r: any) => r.title === labelTitle)
  if (!ref) die(`Label "${labelTitle}" not found on issue ${issueId}`)
  const ops = await getOpsClient()
  await ops.removeDoc(C.TagReference, issue.space, ref._id)
  out({ removed: true, identifier: issue.identifier, label: labelTitle })
}

// ---------------------------------------------------------------------------
// Tag categories
// ---------------------------------------------------------------------------

export async function cmdListTagCategories(flags: Record<string, string | boolean>): Promise<void> {
  const client = await getClient()
  const limit = flags['limit'] ? parseInt(flags['limit'] as string) : 100
  const cats = await client.findAll(C.TagCategory, {}, { limit })
  out(cats)
}

export async function cmdCreateTagCategory(positional: string[], flags: Record<string, string | boolean>): Promise<void> {
  const label = positional[0] ?? (flags['label'] as string)
  if (!label) die('create-tag-category LABEL --target-class CLASS [--description D] [--default]')
  const targetClass = (flags['target-class'] as string) ?? C.Issue
  const client = await getClient()
  const existing = await client.findAll(C.TagCategory, { label } as any, { limit: 1 })
  if (existing.length > 0) {
    out({ created: false, _id: existing[0]._id, label, message: 'Category already exists' })
    return
  }
  const ops = await getOpsClient()
  const attrs: any = {
    label,
    targetClass,
    description: (flags['description'] as string) ?? '',
    default: Boolean(flags['default']),
    tags: [],
  }
  const id = await ops.createDoc(C.TagCategory, 'tags:space:Tags' as any, attrs)
  out({ created: true, label, _id: id })
}

export async function cmdUpdateTagCategory(positional: string[], flags: Record<string, string | boolean>): Promise<void> {
  const categoryId = positional[0]
  if (!categoryId) die('update-tag-category CATEGORY_ID [--label L] [--description D]')
  const client = await getClient()
  const cat = await client.findOne(C.TagCategory, { _id: categoryId as any })
  if (!cat) die(`Tag category not found: ${categoryId}`)
  const ops = await getOpsClient()
  const changes: any = {}
  if (flags['label']) changes.label = flags['label']
  if (flags['description'] !== undefined) changes.description = flags['description']
  if (Object.keys(changes).length === 0) die('update-tag-category: no fields specified')
  await ops.updateDoc(C.TagCategory, (cat as any).space ?? 'tags:space:Tags' as any, (cat as any)._id, changes)
  out({ updated: true, _id: categoryId })
}

export async function cmdDeleteTagCategory(positional: string[], flags: Record<string, string | boolean>): Promise<void> {
  const categoryId = positional[0]
  if (!categoryId) die('delete-tag-category CATEGORY_ID --yes')
  if (!flags['yes']) die('delete-tag-category: pass --yes to confirm.')
  const client = await getClient()
  const cat = await client.findOne(C.TagCategory, { _id: categoryId as any })
  if (!cat) die(`Tag category not found: ${categoryId}`)
  const ops = await getOpsClient()
  await ops.removeDoc(C.TagCategory, (cat as any).space ?? 'tags:space:Tags' as any, (cat as any)._id)
  out({ deleted: true, _id: categoryId })
}
