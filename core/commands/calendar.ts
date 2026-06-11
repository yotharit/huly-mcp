import { getClient, getOpsClient } from '../lib/client.js'
import { C } from '../lib/constants.js'
import { die, out } from '../lib/output.js'

const VISIBILITY_MAP: Record<string, string> = {
  public: 'public', freeBusy: 'freeBusy', private: 'private',
}

async function getPrimaryCalendar(client: any, account: any): Promise<any> {
  const cals = await client.findAll(C.Calendar, { createdBy: account.primarySocialId } as any, { limit: 50 })
  if (cals.length === 0) {
    // Fall back to first visible writable calendar
    const all = await client.findAll(C.Calendar, { hidden: { $ne: true } } as any, { limit: 50 })
    if (all.length === 0) die('No calendars available')
    return all[0]
  }
  return cals[0]
}

export async function cmdListCalendars(_flags: Record<string, string | boolean>): Promise<void> {
  const client = await getClient()
  const calendars = await client.findAll(C.Calendar, { hidden: { $ne: true } } as any, { limit: 200 })
  out(calendars)
}

export async function cmdCreateEvent(positional: string[], flags: Record<string, string | boolean>): Promise<void> {
  const title = positional[0] ?? (flags['title'] as string)
  const date = flags['date'] ? parseInt(flags['date'] as string) : undefined
  if (!title || !date) die('create-event TITLE --date UNIX_MS [--due-date MS] [--description D] [--location L] [--all-day] [--visibility public|freeBusy|private] [--participants EMAIL,...] [--calendar CAL_ID]')
  const dueDate = flags['due-date'] ? parseInt(flags['due-date'] as string) : date + 60 * 60 * 1000
  const client = await getClient()
  const account = await client.getAccount()
  let calendarId = flags['calendar'] as string | undefined
  if (!calendarId) {
    const cal = await getPrimaryCalendar(client, account)
    calendarId = cal._id
  }
  const ops = await getOpsClient()
  const participants = flags['participants']
    ? (flags['participants'] as string).split(',').map((s) => s.trim()).filter(Boolean)
    : []
  const attrs: any = {
    title,
    date,
    dueDate,
    description: (flags['description'] as string) ?? '',
    location: (flags['location'] as string) ?? '',
    allDay: Boolean(flags['all-day']),
    participants,
    visibility: flags['visibility'] ? VISIBILITY_MAP[(flags['visibility'] as string)] ?? 'public' : 'public',
    calendar: calendarId,
    eventId: 'evt-' + Math.random().toString(36).slice(2),
    reminders: [],
    access: 'owner',
  }
  const id = await ops.createDoc(C.Event, calendarId as any, attrs)
  out({ created: true, title, _id: id })
}

export async function cmdListEvents(positional: string[], flags: Record<string, string | boolean>): Promise<void> {
  const client = await getClient()
  const limit = flags['limit'] ? parseInt(flags['limit'] as string) : 50
  const query: Record<string, unknown> = {}
  if (flags['from']) query['date'] = { $gte: parseInt(flags['from'] as string) }
  if (flags['to']) query['dueDate'] = { $lte: parseInt(flags['to'] as string) }
  const events = await client.findAll(C.Event, query, { limit, sort: { date: 1 } as any })
  out(events)
  void positional
}

export async function cmdGetEvent(positional: string[], _flags: Record<string, string | boolean>): Promise<void> {
  const eventId = positional[0]
  if (!eventId) die('get-event EVENT_ID')
  const client = await getClient()
  let ev = await client.findOne(C.Event, { _id: eventId as any })
  if (!ev) ev = await client.findOne(C.Event, { eventId } as any)
  if (!ev) die(`Event not found: ${eventId}`)
  out(ev)
}

export async function cmdUpdateEvent(positional: string[], flags: Record<string, string | boolean>): Promise<void> {
  const eventId = positional[0]
  if (!eventId) die('update-event EVENT_ID [--title T] [--date MS] [--due-date MS] [--description D] [--location L] [--all-day] [--visibility V]')
  const client = await getClient()
  let ev: any = await client.findOne(C.Event, { _id: eventId as any })
  if (!ev) ev = await client.findOne(C.Event, { eventId } as any)
  if (!ev) die(`Event not found: ${eventId}`)
  const ops = await getOpsClient()
  const changes: any = {}
  if (flags['title']) changes.title = flags['title']
  if (flags['date']) changes.date = parseInt(flags['date'] as string)
  if (flags['due-date']) changes.dueDate = parseInt(flags['due-date'] as string)
  if (flags['description'] !== undefined) changes.description = flags['description']
  if (flags['location'] !== undefined) changes.location = flags['location']
  if (flags['all-day'] !== undefined) changes.allDay = Boolean(flags['all-day'])
  if (flags['visibility']) changes.visibility = VISIBILITY_MAP[flags['visibility'] as string]
  if (Object.keys(changes).length === 0) die('update-event: no fields specified')
  await ops.updateDoc(C.Event, ev.space, ev._id, changes)
  out({ updated: true, _id: ev._id })
}

export async function cmdDeleteEvent(positional: string[], flags: Record<string, string | boolean>): Promise<void> {
  const eventId = positional[0]
  if (!eventId) die('delete-event EVENT_ID --yes')
  if (!flags['yes']) die('delete-event: pass --yes to confirm.')
  const client = await getClient()
  let ev: any = await client.findOne(C.Event, { _id: eventId as any })
  if (!ev) ev = await client.findOne(C.Event, { eventId } as any)
  if (!ev) ev = await client.findOne(C.ReccuringEvent, { _id: eventId as any })
  if (!ev) die(`Event not found: ${eventId}`)
  const ops = await getOpsClient()
  await ops.removeDoc(ev._class, ev.space, ev._id)
  out({ deleted: true, _id: ev._id })
}

export async function cmdCreateRecurringEvent(positional: string[], flags: Record<string, string | boolean>): Promise<void> {
  const title = positional[0] ?? (flags['title'] as string)
  const startDate = flags['start-date'] ? parseInt(flags['start-date'] as string) : undefined
  const rulesRaw = flags['rules'] as string | undefined
  if (!title || !startDate || !rulesRaw) die('create-recurring-event TITLE --start-date MS --rules JSON [--due-date MS] [--description D] [--location L] [--all-day] [--participants E,...] [--visibility V] [--timezone TZ] [--calendar CAL_ID]')
  let rules: any
  try { rules = JSON.parse(rulesRaw) } catch { die('Invalid JSON for --rules') }
  const dueDate = flags['due-date'] ? parseInt(flags['due-date'] as string) : startDate + 60 * 60 * 1000
  const client = await getClient()
  const account = await client.getAccount()
  let calendarId = flags['calendar'] as string | undefined
  if (!calendarId) {
    const cal = await getPrimaryCalendar(client, account)
    calendarId = cal._id
  }
  const participants = flags['participants']
    ? (flags['participants'] as string).split(',').map((s) => s.trim()).filter(Boolean)
    : []
  const ops = await getOpsClient()
  const attrs: any = {
    title,
    date: startDate,
    dueDate,
    description: (flags['description'] as string) ?? '',
    location: (flags['location'] as string) ?? '',
    allDay: Boolean(flags['all-day']),
    participants,
    visibility: flags['visibility'] ? VISIBILITY_MAP[flags['visibility'] as string] ?? 'public' : 'public',
    calendar: calendarId,
    rules,
    timeZone: (flags['timezone'] as string) ?? 'UTC',
    eventId: 'rec-' + Math.random().toString(36).slice(2),
    reminders: [],
    access: 'owner',
    exdate: [],
  }
  const id = await ops.createDoc(C.ReccuringEvent, calendarId as any, attrs)
  out({ created: true, title, _id: id })
}

export async function cmdListRecurringEvents(flags: Record<string, string | boolean>): Promise<void> {
  const client = await getClient()
  const limit = flags['limit'] ? parseInt(flags['limit'] as string) : 50
  const events = await client.findAll(C.ReccuringEvent, {}, { limit, sort: { modifiedOn: -1 } as any })
  out(events)
}

export async function cmdListEventInstances(positional: string[], flags: Record<string, string | boolean>): Promise<void> {
  const recurringId = positional[0]
  if (!recurringId) die('list-event-instances RECURRING_EVENT_ID [--from MS] [--to MS] [--limit N]')
  const client = await getClient()
  const query: Record<string, unknown> = { recurringEventId: recurringId }
  if (flags['from']) query['date'] = { $gte: parseInt(flags['from'] as string) }
  if (flags['to']) query['dueDate'] = { $lte: parseInt(flags['to'] as string) }
  const limit = flags['limit'] ? parseInt(flags['limit'] as string) : 50
  const instances = await client.findAll(C.ReccuringInstance, query, { limit, sort: { date: 1 } as any })
  out(instances)
}

export async function cmdCreateWorkSlot(positional: string[], flags: Record<string, string | boolean>): Promise<void> {
  const todoId = positional[0] ?? (flags['todo'] as string)
  const date = flags['date'] ? parseInt(flags['date'] as string) : undefined
  const dueDate = flags['due-date'] ? parseInt(flags['due-date'] as string) : undefined
  if (!todoId || date === undefined || dueDate === undefined) die('create-work-slot TODO_ID --date MS --due-date MS')
  const client = await getClient()
  const todo: any = await client.findOne(C.ToDo, { _id: todoId as any })
  if (!todo) die(`Todo not found: ${todoId}`)
  const ops = await getOpsClient()
  const attrs: any = {
    attachedTo: todoId,
    attachedToClass: C.ToDo,
    date,
    dueDate,
    title: todo.title ?? 'Work slot',
    description: '',
    eventId: 'ws-' + Math.random().toString(36).slice(2),
    reminders: [],
    access: 'owner',
    participants: [],
    visibility: 'public',
    allDay: false,
  }
  const id = await ops.addCollection(C.CalendarWorkSlot, todo.space ?? C.TimeSpace, todoId, C.ToDo, 'workslots', attrs)
  out({ created: true, _id: id })
}

export async function cmdListWorkSlots(_positional: string[], flags: Record<string, string | boolean>): Promise<void> {
  const client = await getClient()
  const query: Record<string, unknown> = {}
  if (flags['employee']) query['user'] = flags['employee']
  if (flags['from']) query['date'] = { $gte: parseInt(flags['from'] as string) }
  if (flags['to']) query['dueDate'] = { $lte: parseInt(flags['to'] as string) }
  const limit = flags['limit'] ? parseInt(flags['limit'] as string) : 50
  const slots = await client.findAll(C.CalendarWorkSlot, query, { limit, sort: { date: 1 } as any })
  out(slots)
}
