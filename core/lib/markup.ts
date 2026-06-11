import { getWorkspaceInfo, getOpsClient } from './client.js'
import { collabGetClient, markdownToMarkup } from './hcengineering.js'

export async function setDescription(objectClass: string, objectId: string, space: string, markdown: string, existingBlobRef?: string): Promise<void> {
  const { info, config } = await getWorkspaceInfo()
  const endpoint = info.endpoint.replace('ws', 'http')
  const ops = await getOpsClient()
  void endpoint
  const collab = collabGetClient(info.workspaceId, info.token, config.COLLABORATOR_URL)
  const pmJson = markdownToMarkup(markdown)
  const doc = { objectClass, objectId, objectAttr: 'description' }
  const markup = JSON.stringify(pmJson)
  if (existingBlobRef) {
    await collab.updateMarkup(doc, markup)
  } else {
    const blobRef = await collab.createMarkup(doc, markup)
    const opsClient = await getOpsClient()
    await opsClient.updateDoc(objectClass as any, space, objectId, { description: blobRef })
  }
}

export async function getMarkdownContent(objectClass: string, objectId: string, blobRef: string, workspaceInfo?: { info: any; config: any }): Promise<string | null> {
  try {
    const { info, config } = workspaceInfo ?? await getWorkspaceInfo()
    const collab = collabGetClient(info.workspaceId, info.token, config.COLLABORATOR_URL)
    const doc = { objectClass, objectId, objectAttr: 'description' }
    void blobRef
    const markup = await collab.getMarkup(doc)
    if (!markup) return null
    // Convert markup back to markdown if possible
    return typeof markup === 'string' ? markup : JSON.stringify(markup)
  } catch {
    return null
  }
}
