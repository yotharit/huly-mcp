export const TX_CREATE = 'core:class:TxCreateDoc' as any
export const TX_UPDATE = 'core:class:TxUpdateDoc' as any
export const TX_REMOVE = 'core:class:TxRemoveDoc' as any
export const TX_COLL = 'core:class:TxCollectionCUD' as any
export const TX_SPACE = 'core:space:Tx' as any

export const PRIORITY_MAP: Record<string, number> = {
  'no-priority': 0, nopriority: 0, none: 0,
  urgent: 1, high: 2, medium: 3, normal: 3, low: 4,
}

export function genId(): string {
  try { return (globalThis as any).crypto.randomUUID().replace(/-/g, '') }
  catch { return Math.random().toString(36).slice(2) + Date.now().toString(36) }
}

export function txMeta(account: any): any {
  const now = Date.now()
  return { space: TX_SPACE, modifiedBy: account.primarySocialId, modifiedOn: now, createdBy: account.primarySocialId, createdOn: now }
}

export function txCreate(account: any, objectClass: any, objectSpace: any, attributes: any, objectId?: string): any {
  return { ...txMeta(account), _class: TX_CREATE, objectId: objectId ?? genId(), objectClass, objectSpace, attributes }
}

export function txUpdate(account: any, objectClass: any, objectSpace: any, objectId: string, operations: any): any {
  const { createdBy: _cb, createdOn: _co, ...meta } = txMeta(account)
  return { ...meta, _class: TX_UPDATE, objectId, objectClass, objectSpace, operations }
}

export function txRemove(account: any, objectClass: any, objectSpace: any, objectId: string): any {
  const { createdBy: _cb, createdOn: _co, ...meta } = txMeta(account)
  return { ...meta, _class: TX_REMOVE, objectId, objectClass, objectSpace }
}

export function txCollAdd(account: any, parentClass: any, parentSpace: any, parentId: string, collection: string, childClass: any, attributes: any, childId?: string): any {
  const id = childId ?? genId()
  const now = Date.now()
  const childAttrs = { attachedTo: parentId, attachedToClass: parentClass, collection, ...attributes }
  const childTx = { _class: TX_CREATE, space: TX_SPACE, objectId: id, objectClass: childClass, objectSpace: parentSpace, attributes: childAttrs, modifiedBy: account.primarySocialId, modifiedOn: now, createdBy: account.primarySocialId, createdOn: now }
  return { _class: TX_COLL, space: TX_SPACE, objectId: parentId, objectClass: parentClass, objectSpace: parentSpace, collection, tx: childTx, modifiedBy: account.primarySocialId, modifiedOn: now, createdBy: account.primarySocialId, createdOn: now }
}

export function txCollRemove(account: any, parentClass: any, parentSpace: any, parentId: string, collection: string, childClass: any, childId: string): any {
  const now = Date.now()
  const childTx = { _class: TX_REMOVE, space: TX_SPACE, objectId: childId, objectClass: childClass, objectSpace: parentSpace, modifiedBy: account.primarySocialId, modifiedOn: now, createdBy: account.primarySocialId, createdOn: now }
  return { _class: TX_COLL, space: TX_SPACE, objectId: parentId, objectClass: parentClass, objectSpace: parentSpace, collection, tx: childTx, modifiedBy: account.primarySocialId, modifiedOn: now, createdBy: account.primarySocialId, createdOn: now }
}

export function txCollUpdate(account: any, parentClass: any, parentSpace: any, parentId: string, collection: string, childClass: any, childId: string, operations: any): any {
  const now = Date.now()
  const childTx = { _class: TX_UPDATE, space: TX_SPACE, objectId: childId, objectClass: childClass, objectSpace: parentSpace, operations, modifiedBy: account.primarySocialId, modifiedOn: now, createdBy: account.primarySocialId, createdOn: now }
  return { _class: TX_COLL, space: TX_SPACE, objectId: parentId, objectClass: parentClass, objectSpace: parentSpace, collection, tx: childTx, modifiedBy: account.primarySocialId, modifiedOn: now, createdBy: account.primarySocialId, createdOn: now }
}
