import { readFileSync, statSync } from 'node:fs'
import { basename } from 'node:path'
import { getClient, getOpsClient, getWorkspaceInfo } from '../lib/client.js'
import { C } from '../lib/constants.js'
import { die, out } from '../lib/output.js'
import { resolveIssue, resolveTeamspace, resolveDocument } from '../lib/resolvers.js'

// Upload a blob to Huly's file storage. Returns blob _id (used as `file` in Attachment).
async function uploadBlob(filename: string, contentType: string, bytes: Buffer): Promise<{ id: string; url: string; size: number }> {
  const { info, config } = await getWorkspaceInfo()
  const front = config.FRONT_URL ?? config.UPLOAD_URL ?? info.endpoint?.replace(/^ws/, 'http')
  if (!front) die('Cannot determine upload URL: FRONT_URL/UPLOAD_URL missing from server config')
  const uploadUrl = `${front.replace(/\/$/, '')}/files?workspace=${encodeURIComponent(info.workspaceId)}`
  const fd = new FormData()
  const blob = new Blob([bytes as unknown as BlobPart], { type: contentType })
  fd.append('file', blob, filename)
  const res = await fetch(uploadUrl, {
    method: 'POST',
    headers: { Authorization: `Bearer ${info.token}` },
    body: fd as any,
  })
  if (!res.ok) {
    const txt = await res.text().catch(() => '')
    die(`Upload failed: ${res.status} ${res.statusText} ${txt}`)
  }
  const body = await res.text()
  let id = body
  try {
    const j = JSON.parse(body)
    id = j.id ?? j.uuid ?? j.blobId ?? body
  } catch { /* plain string id */ }
  id = id.trim().replace(/^"|"$/g, '')
  const url = `${front.replace(/\/$/, '')}/files/${encodeURIComponent(id)}`
  return { id, url, size: bytes.length }
}

async function readSource(flags: Record<string, string | boolean>, filename: string): Promise<Buffer> {
  const filePath = flags['file-path'] as string | undefined
  const fileUrl = flags['file-url'] as string | undefined
  const data = flags['data'] as string | undefined
  const provided = [filePath, fileUrl, data].filter(Boolean).length
  if (provided !== 1) die('Provide exactly one of --file-path, --file-url, --data')
  if (filePath) return readFileSync(filePath)
  if (fileUrl) {
    const r = await fetch(fileUrl)
    if (!r.ok) die(`Fetch failed: ${r.status}`)
    return Buffer.from(await r.arrayBuffer())
  }
  if (data) return Buffer.from(data, 'base64')
  die('No source provided')
  void filename
}

export async function cmdUploadFile(_positional: string[], flags: Record<string, string | boolean>): Promise<void> {
  const filename = flags['filename'] as string | undefined
  const contentType = flags['content-type'] as string | undefined
  if (!filename || !contentType) die('upload-file --filename F --content-type T (--file-path P | --file-url U | --data B64)')
  const bytes = await readSource(flags, filename)
  const result = await uploadBlob(filename, contentType, bytes)
  out({ uploaded: true, ...result })
}

export async function cmdAddAttachment(_positional: string[], flags: Record<string, string | boolean>): Promise<void> {
  const objectId = flags['object-id'] as string | undefined
  const objectClass = flags['object-class'] as string | undefined
  const space = flags['space'] as string | undefined
  const filename = flags['filename'] as string | undefined
  const contentType = flags['content-type'] as string | undefined
  if (!objectId || !objectClass || !space || !filename || !contentType)
    die('add-attachment --object-id ID --object-class CLASS --space SPACE --filename F --content-type T (--file-path | --file-url | --data) [--description D] [--pinned]')
  const bytes = await readSource(flags, filename)
  const { id: blobId, url, size } = await uploadBlob(filename, contentType, bytes)
  const ops = await getOpsClient()
  const attrs: any = {
    name: filename,
    file: blobId,
    type: contentType,
    size,
    lastModified: Date.now(),
    description: (flags['description'] as string) ?? '',
    pinned: Boolean(flags['pinned']),
  }
  const id = await ops.addCollection(C.Attachment, space as any, objectId, objectClass as any, 'attachments', attrs)
  out({ attached: true, _id: id, blob: blobId, url, name: filename })
}

export async function cmdAddIssueAttachment(positional: string[], flags: Record<string, string | boolean>): Promise<void> {
  const identifier = positional[0] ?? (flags['identifier'] as string)
  if (!identifier) die('add-issue-attachment IDENTIFIER --filename F --content-type T (--file-path | --file-url | --data) [--description D] [--pinned]')
  const filename = flags['filename'] as string | undefined
  const contentType = flags['content-type'] as string | undefined
  const filePath = flags['file-path'] as string | undefined
  // Infer filename/contentType from filePath if missing
  const inferredName = filename ?? (filePath ? basename(filePath) : undefined)
  if (!inferredName || !contentType) die('--filename and --content-type required (filename can be inferred from --file-path)')
  const client = await getClient()
  const issue = await resolveIssue(client, identifier)
  const bytes = await readSource(flags, inferredName)
  if (filePath && !flags['size']) statSync(filePath) // probe existence
  const { id: blobId, url, size } = await uploadBlob(inferredName, contentType, bytes)
  const ops = await getOpsClient()
  const attrs: any = {
    name: inferredName,
    file: blobId,
    type: contentType,
    size,
    lastModified: Date.now(),
    description: (flags['description'] as string) ?? '',
    pinned: Boolean(flags['pinned']),
  }
  const id = await ops.addCollection(C.Attachment, issue.space, issue._id, C.Issue, 'attachments', attrs)
  out({ attached: true, _id: id, blob: blobId, url, identifier: issue.identifier })
}

export async function cmdAddDocumentAttachment(positional: string[], flags: Record<string, string | boolean>): Promise<void> {
  const teamspaceId = positional[0]
  const docId = positional[1]
  if (!teamspaceId || !docId) die('add-document-attachment TEAMSPACE DOCUMENT --filename F --content-type T (--file-path | --file-url | --data) [--description D] [--pinned]')
  const filename = flags['filename'] as string | undefined
  const contentType = flags['content-type'] as string | undefined
  const filePath = flags['file-path'] as string | undefined
  const inferredName = filename ?? (filePath ? basename(filePath) : undefined)
  if (!inferredName || !contentType) die('--filename and --content-type required')
  const client = await getClient()
  const ts = await resolveTeamspace(client, teamspaceId)
  const doc = await resolveDocument(client, ts._id, docId)
  const bytes = await readSource(flags, inferredName)
  const { id: blobId, url, size } = await uploadBlob(inferredName, contentType, bytes)
  const ops = await getOpsClient()
  const attrs: any = {
    name: inferredName,
    file: blobId,
    type: contentType,
    size,
    lastModified: Date.now(),
    description: (flags['description'] as string) ?? '',
    pinned: Boolean(flags['pinned']),
  }
  const id = await ops.addCollection(C.Attachment, ts._id, doc._id, C.Document, 'attachments', attrs)
  out({ attached: true, _id: id, blob: blobId, url, document: doc.title })
}

export async function cmdListAttachments(_positional: string[], flags: Record<string, string | boolean>): Promise<void> {
  const objectId = flags['object-id'] as string | undefined
  const objectClass = flags['object-class'] as string | undefined
  if (!objectId) die('list-attachments --object-id ID [--object-class CLASS] [--limit N]')
  const limit = flags['limit'] ? parseInt(flags['limit'] as string) : 50
  const client = await getClient()
  const q: Record<string, unknown> = { attachedTo: objectId }
  if (objectClass) q.attachedToClass = objectClass
  const list = await client.findAll(C.Attachment, q, { limit, sort: { modifiedOn: -1 } as any })
  out(list)
}

export async function cmdGetAttachment(positional: string[], _flags: Record<string, string | boolean>): Promise<void> {
  const id = positional[0]
  if (!id) die('get-attachment ATTACHMENT_ID')
  const client = await getClient()
  const att: any = await client.findOne(C.Attachment, { _id: id as any })
  if (!att) die(`Attachment not found: ${id}`)
  const { info, config } = await getWorkspaceInfo()
  const front = config.FRONT_URL ?? config.UPLOAD_URL ?? info.endpoint?.replace(/^ws/, 'http')
  const url = front ? `${front.replace(/\/$/, '')}/files/${encodeURIComponent(att.file)}` : null
  out({ ...att, downloadUrl: url })
}

export async function cmdDownloadAttachment(positional: string[], _flags: Record<string, string | boolean>): Promise<void> {
  const id = positional[0]
  if (!id) die('download-attachment ATTACHMENT_ID')
  const client = await getClient()
  const att: any = await client.findOne(C.Attachment, { _id: id as any })
  if (!att) die(`Attachment not found: ${id}`)
  const { info, config } = await getWorkspaceInfo()
  const front = config.FRONT_URL ?? config.UPLOAD_URL ?? info.endpoint?.replace(/^ws/, 'http')
  const url = front ? `${front.replace(/\/$/, '')}/files/${encodeURIComponent(att.file)}` : null
  out({ name: att.name, type: att.type, size: att.size, downloadUrl: url })
}

export async function cmdUpdateAttachment(positional: string[], flags: Record<string, string | boolean>): Promise<void> {
  const id = positional[0]
  if (!id) die('update-attachment ATTACHMENT_ID [--description D|null] [--pinned true|false]')
  const client = await getClient()
  const att: any = await client.findOne(C.Attachment, { _id: id as any })
  if (!att) die(`Attachment not found: ${id}`)
  const ops = await getOpsClient()
  const changes: any = {}
  if (flags['description'] !== undefined) changes.description = flags['description'] === 'null' ? null : flags['description']
  if (flags['pinned'] !== undefined) changes.pinned = flags['pinned'] === true || flags['pinned'] === 'true'
  if (Object.keys(changes).length === 0) die('update-attachment: no fields specified')
  await ops.updateDoc(C.Attachment, att.space, att._id, changes)
  out({ updated: true, _id: id })
}

export async function cmdDeleteAttachment(positional: string[], flags: Record<string, string | boolean>): Promise<void> {
  const id = positional[0]
  if (!id) die('delete-attachment ATTACHMENT_ID --yes')
  if (!flags['yes']) die('delete-attachment: pass --yes to confirm.')
  const client = await getClient()
  const att: any = await client.findOne(C.Attachment, { _id: id as any })
  if (!att) die(`Attachment not found: ${id}`)
  const ops = await getOpsClient()
  await ops.removeDoc(C.Attachment, att.space, att._id)
  out({ deleted: true, _id: id })
}

export async function cmdPinAttachment(positional: string[], flags: Record<string, string | boolean>): Promise<void> {
  const id = positional[0]
  if (!id) die('pin-attachment ATTACHMENT_ID --pinned true|false')
  if (flags['pinned'] === undefined) die('--pinned is required')
  const pinned = flags['pinned'] === true || flags['pinned'] === 'true'
  const client = await getClient()
  const att: any = await client.findOne(C.Attachment, { _id: id as any })
  if (!att) die(`Attachment not found: ${id}`)
  const ops = await getOpsClient()
  await ops.updateDoc(C.Attachment, att.space, att._id, { pinned })
  out({ updated: true, _id: id, pinned })
}
