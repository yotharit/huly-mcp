import { getClient, getOpsClient } from '../lib/client.js'
import { C } from '../lib/constants.js'
import { die, out } from '../lib/output.js'
import { resolveProject, resolveComponent } from '../lib/resolvers.js'

export async function cmdComponents(positional: string[], _flags: Record<string, string | boolean>): Promise<void> {
  const identifier = positional[0]
  if (!identifier) die('components PROJECT')
  const client = await getClient()
  const proj = await resolveProject(client, identifier)
  const components = await client.findAll(C.Component, { space: proj._id } as any, { limit: 200 })
  out(components)
}

export async function cmdGetComponent(positional: string[], _flags: Record<string, string | boolean>): Promise<void> {
  const projectId = positional[0]
  const componentId = positional[1]
  if (!projectId || !componentId) die('get-component PROJECT COMPONENT')
  const client = await getClient()
  const proj = await resolveProject(client, projectId)
  const c = await resolveComponent(client, proj._id, componentId)
  out(c)
}

export async function cmdCreateComponent(positional: string[], flags: Record<string, string | boolean>): Promise<void> {
  const projectId = positional[0] ?? (flags['project'] as string)
  const label = positional[1] ?? (flags['label'] as string)
  if (!projectId || !label) die('create-component PROJECT LABEL [--description D]')
  const client = await getClient()
  const proj = await resolveProject(client, projectId)
  const ops = await getOpsClient()
  const attrs: any = { label, lead: null }
  if (flags['description']) attrs.description = flags['description'] as string
  const id = await ops.addCollection(C.Component, proj._id, proj._id, C.Project, 'components', attrs)
  out({ created: true, label, _id: id })
}

export async function cmdUpdateComponent(positional: string[], flags: Record<string, string | boolean>): Promise<void> {
  const projectId = positional[0]
  const componentId = positional[1]
  if (!projectId || !componentId) die('update-component PROJECT COMPONENT [--label L] [--description D]')
  const client = await getClient()
  const proj = await resolveProject(client, projectId)
  const c = await resolveComponent(client, proj._id, componentId)
  const ops = await getOpsClient()
  const changes: any = {}
  if (flags['label']) changes.label = flags['label']
  if (flags['description'] !== undefined) changes.description = flags['description']
  if (Object.keys(changes).length === 0) die('update-component: no fields specified (--label, --description)')
  await ops.updateDoc(C.Component, proj._id, c._id, changes)
  out({ updated: true, label: c.label })
}

export async function cmdDeleteComponent(positional: string[], flags: Record<string, string | boolean>): Promise<void> {
  const projectId = positional[0]
  const componentId = positional[1]
  if (!projectId || !componentId) die('delete-component PROJECT COMPONENT --yes')
  if (!flags['yes']) die('delete-component: pass --yes to confirm.')
  const client = await getClient()
  const proj = await resolveProject(client, projectId)
  const c = await resolveComponent(client, proj._id, componentId)
  const ops = await getOpsClient()
  await ops.removeDoc(C.Component, proj._id, c._id)
  out({ deleted: true, label: c.label })
}
