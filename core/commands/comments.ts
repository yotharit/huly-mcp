import { getClient, getOpsClient } from '../lib/client.js'
import { C } from '../lib/constants.js'
import { die, out } from '../lib/output.js'
import { resolveIssue } from '../lib/resolvers.js'

export async function cmdAddComment(positional: string[], flags: Record<string, string | boolean>): Promise<void> {
  const id = positional[0] ?? (flags['issue'] as string)
  const body = positional.slice(1).join(' ') || (flags['body'] as string)
  if (!id) die('add-comment IDENTIFIER BODY')
  if (!body) die('add-comment: comment body is required')
  const client = await getClient()
  const issue = await resolveIssue(client, id)
  const ops = await getOpsClient()
  const commentId = await ops.addCollection(C.ChatMessage, issue.space, issue._id, C.Issue, 'comments', { message: body, attachments: 0, mentions: [] })
  out({ created: true, _id: commentId })
}

export async function cmdListComments(positional: string[], flags: Record<string, string | boolean>): Promise<void> {
  const id = positional[0] ?? (flags['issue'] as string)
  if (!id) die('list-comments IDENTIFIER [--limit N]')
  const client = await getClient()
  const issue = await resolveIssue(client, id)
  const limit = flags['limit'] ? parseInt(flags['limit'] as string) : 50
  const comments = await client.findAll(C.ChatMessage, { attachedTo: issue._id } as any, {
    limit,
    sort: { createdOn: 1 } as any,
  })
  out(comments.map((c: any) => ({
    _id: c._id,
    message: c.message,
    createdBy: c.createdBy,
    createdOn: c.createdOn,
    modifiedOn: c.modifiedOn,
  })))
}

export async function cmdUpdateComment(positional: string[], flags: Record<string, string | boolean>): Promise<void> {
  const issueId = positional[0] ?? (flags['issue'] as string)
  const commentId = positional[1] ?? (flags['comment'] as string)
  const body = positional.slice(2).join(' ') || (flags['body'] as string)
  if (!issueId || !commentId) die('update-comment IDENTIFIER COMMENT_ID BODY')
  if (!body) die('update-comment: body is required')
  const client = await getClient()
  const issue = await resolveIssue(client, issueId)
  const ops = await getOpsClient()
  await ops.updateDoc(C.ChatMessage, issue.space, commentId, { message: body })
  out({ updated: true, _id: commentId })
}

export async function cmdDeleteComment(positional: string[], flags: Record<string, string | boolean>): Promise<void> {
  const issueId = positional[0] ?? (flags['issue'] as string)
  const commentId = positional[1] ?? (flags['comment'] as string)
  if (!issueId || !commentId) die('delete-comment IDENTIFIER COMMENT_ID --yes')
  if (!flags['yes']) die('delete-comment: pass --yes to confirm.')
  const client = await getClient()
  const issue = await resolveIssue(client, issueId)
  const ops = await getOpsClient()
  await ops.removeDoc(C.ChatMessage, issue.space, commentId)
  out({ deleted: true, _id: commentId })
}
