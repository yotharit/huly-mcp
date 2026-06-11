import { getClient, getOpsClient, getWorkspaceInfo } from '../lib/client.js'
import { C } from '../lib/constants.js'
import { die, out } from '../lib/output.js'
import { collabGetClient, markdownToMarkup } from '../lib/hcengineering.js'

async function resolveCardSpace(client: any, idOrName: string): Promise<any> {
  const spaces = await client.findAll(C.CardSpace, {}, { limit: 200 })
  const s = spaces.find((x: any) => x._id === idOrName || x.name === idOrName)
  if (!s) die(`Card space not found: ${idOrName}`)
  return s
}

async function resolveCard(client: any, spaceId: string, idOrTitle: string): Promise<any> {
  const cards = await client.findAll(C.Card, { space: spaceId } as any, { limit: 500 })
  const c = cards.find((x: any) => x._id === idOrTitle || x.title === idOrTitle)
  if (!c) die(`Card not found: ${idOrTitle}`)
  return c
}

async function resolveMasterTagByName(client: any, spaceId: string, name: string): Promise<string> {
  const tags = await client.findAll(C.MasterTag, {}, { limit: 200 })
  const tag = tags.find((t: any) => t._id === name || t.label === name || t.name === name)
  if (!tag) die(`Master tag not found: ${name}`)
  void spaceId
  return tag._id
}

export async function cmdListCardSpaces(flags: Record<string, string | boolean>): Promise<void> {
  const client = await getClient()
  const limit = flags['limit'] ? parseInt(flags['limit'] as string) : 100
  const query: Record<string, unknown> = {}
  if (!flags['include-archived']) query['archived'] = { $ne: true }
  const spaces = await client.findAll(C.CardSpace, query, { limit })
  out(spaces)
}

export async function cmdListMasterTags(positional: string[], _flags: Record<string, string | boolean>): Promise<void> {
  const spaceId = positional[0]
  if (!spaceId) die('list-master-tags CARD_SPACE')
  const client = await getClient()
  // Master tags are global, not space-scoped
  const tags = await client.findAll(C.MasterTag, {}, { limit: 200 })
  out(tags)
  void spaceId
}

export async function cmdCreateCard(positional: string[], flags: Record<string, string | boolean>): Promise<void> {
  const spaceId = positional[0]
  const typeName = positional[1] ?? (flags['type'] as string)
  const title = positional[2] ?? (flags['title'] as string)
  if (!spaceId || !typeName || !title) die('create-card CARD_SPACE TYPE TITLE [--content MD] [--parent PARENT]')
  const client = await getClient()
  const space = await resolveCardSpace(client, spaceId)
  const typeRef = await resolveMasterTagByName(client, space._id, typeName)
  const ops = await getOpsClient()
  const attrs: any = {
    title,
    _class: typeRef,
    rank: '0|z:',
    children: 0,
    attachments: 0,
    comments: 0,
  }
  if (flags['parent']) attrs.parent = flags['parent']
  const id = await ops.createDoc(typeRef as any, space._id, attrs)
  // Set content
  if (flags['content']) {
    try {
      const { info, config } = await getWorkspaceInfo()
      const collab = collabGetClient(info.workspaceId, info.token, config.COLLABORATOR_URL)
      const pmJson = markdownToMarkup(flags['content'] as string)
      const docRef = { objectClass: typeRef, objectId: id, objectAttr: 'content' }
      const blobRef = await collab.createMarkup(docRef, JSON.stringify(pmJson))
      await ops.updateDoc(typeRef as any, space._id, id, { content: blobRef })
    } catch (e: any) {
      // Content storage might not be configured; record but don't fail
      out({ created: true, title, _id: id, warning: `Content not stored: ${e?.message ?? e}` })
      return
    }
  }
  out({ created: true, title, _id: id })
}

export async function cmdListCards(positional: string[], flags: Record<string, string | boolean>): Promise<void> {
  const spaceId = positional[0]
  if (!spaceId) die('list-cards CARD_SPACE [--type T] [--title-search S] [--title-regex R] [--content-search S] [--limit N]')
  const client = await getClient()
  const space = await resolveCardSpace(client, spaceId)
  const limit = flags['limit'] ? parseInt(flags['limit'] as string) : 50
  const query: Record<string, unknown> = { space: space._id }
  if (flags['type']) {
    try { query._class = await resolveMasterTagByName(client, space._id, flags['type'] as string) } catch { /* keep */ }
  }
  if (flags['title-search']) query.title = { $like: `%${flags['title-search']}%` }
  if (flags['title-regex']) query.title = { $regex: flags['title-regex'] }
  if (flags['content-search']) query.content = { $like: `%${flags['content-search']}%` }
  const cards = await client.findAll(C.Card, query, { limit, sort: { modifiedOn: -1 } as any })
  out(cards)
}

export async function cmdGetCard(positional: string[], _flags: Record<string, string | boolean>): Promise<void> {
  const spaceId = positional[0]
  const cardId = positional[1]
  if (!spaceId || !cardId) die('get-card CARD_SPACE CARD')
  const client = await getClient()
  const space = await resolveCardSpace(client, spaceId)
  const card = await resolveCard(client, space._id, cardId)
  let content: string | null = null
  try {
    const { info, config } = await getWorkspaceInfo()
    const collab = collabGetClient(info.workspaceId, info.token, config.COLLABORATOR_URL)
    const docRef = { objectClass: card._class, objectId: card._id, objectAttr: 'content' }
    const markup = await collab.getMarkup(docRef)
    if (markup) content = typeof markup === 'string' ? markup : JSON.stringify(markup)
  } catch { /* skip */ }
  out({ ...card, content })
}

export async function cmdUpdateCard(positional: string[], flags: Record<string, string | boolean>): Promise<void> {
  const spaceId = positional[0]
  const cardId = positional[1]
  if (!spaceId || !cardId) die('update-card CARD_SPACE CARD [--title T] [--content MD]')
  const client = await getClient()
  const space = await resolveCardSpace(client, spaceId)
  const card = await resolveCard(client, space._id, cardId)
  const ops = await getOpsClient()
  const changes: any = {}
  if (flags['title']) changes.title = flags['title']
  if (Object.keys(changes).length > 0) {
    await ops.updateDoc(card._class, space._id, card._id, changes)
  }
  if (flags['content']) {
    try {
      const { info, config } = await getWorkspaceInfo()
      const collab = collabGetClient(info.workspaceId, info.token, config.COLLABORATOR_URL)
      const pmJson = markdownToMarkup(flags['content'] as string)
      const docRef = { objectClass: card._class, objectId: card._id, objectAttr: 'content' }
      if (card.content) {
        await collab.updateMarkup(docRef, JSON.stringify(pmJson))
      } else {
        const blobRef = await collab.createMarkup(docRef, JSON.stringify(pmJson))
        await ops.updateDoc(card._class, space._id, card._id, { content: blobRef })
      }
    } catch (e: any) {
      die(`Failed to update content: ${e?.message ?? e}`)
    }
  }
  out({ updated: true, title: card.title })
}

export async function cmdDeleteCard(positional: string[], flags: Record<string, string | boolean>): Promise<void> {
  const spaceId = positional[0]
  const cardId = positional[1]
  if (!spaceId || !cardId) die('delete-card CARD_SPACE CARD --yes')
  if (!flags['yes']) die('delete-card: pass --yes to confirm.')
  const client = await getClient()
  const space = await resolveCardSpace(client, spaceId)
  const card = await resolveCard(client, space._id, cardId)
  const ops = await getOpsClient()
  await ops.removeDoc(card._class, space._id, card._id)
  out({ deleted: true, title: card.title })
}
