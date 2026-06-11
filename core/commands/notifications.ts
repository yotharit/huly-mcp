import { getClient, getOpsClient } from '../lib/client.js'
import { C } from '../lib/constants.js'
import { die, out } from '../lib/output.js'

export async function cmdNotifications(flags: Record<string, string | boolean>): Promise<void> {
  const client = await getClient()
  const limit = flags['limit'] ? parseInt(flags['limit'] as string) : 50
  const query: Record<string, unknown> = {}
  if (flags['unread-only']) query['isRead'] = false
  const notifications = await client.findAll(C.Notification, query, {
    limit,
    sort: { modifiedOn: -1 } as any,
  })
  out(notifications.map((n: any) => ({
    _id: n._id,
    title: n.title,
    body: n.body,
    isRead: n.isRead,
    archived: n.archived,
    modifiedOn: n.modifiedOn,
    objectId: n.objectId,
    objectClass: n.objectClass,
  })))
}

export async function cmdUnreadCount(_flags: Record<string, string | boolean>): Promise<void> {
  const client = await getClient()
  const notifications = await client.findAll(C.Notification, { isRead: false } as any, { limit: 200 })
  out({ unreadCount: notifications.length })
}

export async function cmdMarkRead(positional: string[], _flags: Record<string, string | boolean>): Promise<void> {
  const id = positional[0]
  if (!id) die('mark-read NOTIFICATION_ID')
  const client = await getClient()
  const notification = await client.findOne(C.Notification, { _id: id as any })
  if (!notification) die(`Notification not found: ${id}`)
  const ops = await getOpsClient()
  await ops.updateDoc(C.Notification, (notification as any).space, id, { isRead: true })
  out({ marked: true, _id: id })
}

export async function cmdMarkAllRead(_flags: Record<string, string | boolean>): Promise<void> {
  const client = await getClient()
  const notifications = await client.findAll(C.Notification, { isRead: false } as any, { limit: 200 })
  const ops = await getOpsClient()
  let count = 0
  for (const n of notifications) {
    await ops.updateDoc(C.Notification, (n as any).space, (n as any)._id, { isRead: true })
    count++
  }
  out({ marked: count })
}

export async function cmdArchiveNotification(positional: string[], flags: Record<string, string | boolean>): Promise<void> {
  const id = positional[0]
  if (!id) die('archive-notification NOTIFICATION_ID')
  const client = await getClient()
  const notification = await client.findOne(C.Notification, { _id: id as any })
  if (!notification) die(`Notification not found: ${id}`)
  const ops = await getOpsClient()
  await ops.updateDoc(C.Notification, (notification as any).space, id, { archived: true, isRead: true })
  out({ archived: true, _id: id })
}

export async function cmdArchiveAll(_flags: Record<string, string | boolean>): Promise<void> {
  const client = await getClient()
  const notifications = await client.findAll(C.Notification, { archived: false } as any, { limit: 200 })
  const ops = await getOpsClient()
  let count = 0
  for (const n of notifications) {
    await ops.updateDoc(C.Notification, (n as any).space, (n as any)._id, { archived: true, isRead: true })
    count++
  }
  out({ archived: count })
}

export async function cmdDeleteNotification(positional: string[], flags: Record<string, string | boolean>): Promise<void> {
  const id = positional[0]
  if (!id) die('delete-notification NOTIFICATION_ID --yes')
  if (!flags['yes']) die('delete-notification: pass --yes to confirm.')
  const client = await getClient()
  const notification = await client.findOne(C.Notification, { _id: id as any })
  if (!notification) die(`Notification not found: ${id}`)
  const ops = await getOpsClient()
  await ops.removeDoc(C.Notification, (notification as any).space, id)
  out({ deleted: true, _id: id })
}
