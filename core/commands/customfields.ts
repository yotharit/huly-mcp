import { getClient, getOpsClient } from '../lib/client.js'
import { die, out } from '../lib/output.js'

// Custom fields in Huly are modeled as Mixin definitions or attributes attached to a class.
// We expose a generic shape: list mixin/attribute definitions, read mixin values, and set values.

const ATTR_CLASS = 'core:class:Attribute'
const MIXIN_CLASS = 'core:class:Mixin'

export async function cmdListCustomFields(_positional: string[], flags: Record<string, string | boolean>): Promise<void> {
  const client = await getClient()
  const limit = flags['limit'] ? parseInt(flags['limit'] as string) : 200
  const q: Record<string, unknown> = {}
  if (flags['target-class']) q['attributeOf'] = flags['target-class']
  let fields: any[] = []
  try {
    fields = await client.findAll(ATTR_CLASS as any, q, { limit })
  } catch { /* fall through */ }
  if (fields.length === 0) {
    try {
      fields = await client.findAll(MIXIN_CLASS as any, q, { limit })
    } catch { /* may not exist */ }
  }
  out(fields)
}

export async function cmdGetCustomFieldValues(_positional: string[], flags: Record<string, string | boolean>): Promise<void> {
  const objectId = flags['object-id'] as string | undefined
  const objectClass = flags['object-class'] as string | undefined
  if (!objectId || !objectClass) die('get-custom-field-values --object-id ID --object-class CLASS')
  const client = await getClient()
  const doc: any = await client.findOne(objectClass as any, { _id: objectId as any })
  if (!doc) die(`Object not found: ${objectId}`)
  // Return all fields except core ones
  const core = new Set(['_id', '_class', 'space', 'modifiedOn', 'modifiedBy', 'createdOn', 'createdBy'])
  const custom: Record<string, unknown> = {}
  for (const k of Object.keys(doc)) {
    if (!core.has(k)) custom[k] = doc[k]
  }
  out({ objectId, objectClass, fields: custom })
}

function parseValue(raw: string): unknown {
  if (raw === 'true') return true
  if (raw === 'false') return false
  if (raw === 'null') return null
  if (/^-?\d+$/.test(raw)) return parseInt(raw, 10)
  if (/^-?\d+\.\d+$/.test(raw)) return parseFloat(raw)
  return raw
}

export async function cmdSetCustomField(_positional: string[], flags: Record<string, string | boolean>): Promise<void> {
  const objectId = flags['object-id'] as string | undefined
  const objectClass = flags['object-class'] as string | undefined
  const fieldId = flags['field-id'] as string | undefined
  const rawValue = flags['value'] as string | undefined
  if (!objectId || !objectClass || !fieldId || rawValue === undefined) die('set-custom-field --object-id ID --object-class CLASS --field-id FIELD --value V')
  const client = await getClient()
  const doc: any = await client.findOne(objectClass as any, { _id: objectId as any })
  if (!doc) die(`Object not found: ${objectId}`)
  const ops = await getOpsClient()
  const value = parseValue(rawValue)

  // If fieldId looks like a mixin attribute (contains ':mixin:'), use updateMixin
  if (fieldId.includes(':mixin:') && typeof ops.updateMixin === 'function') {
    const [mixinClass, attr] = fieldId.split('|')
    await ops.updateMixin(objectId, objectClass, doc.space, mixinClass, { [attr]: value })
  } else {
    await ops.updateDoc(objectClass as any, doc.space, doc._id, { [fieldId]: value })
  }
  out({ updated: true, objectId, fieldId, value })
}
