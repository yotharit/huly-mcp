import { env } from './env.js'
import { connectRest, createRestTxOperations, getWorkspaceToken, loadServerConfig } from './hcengineering.js'

export async function getClient(): Promise<any> {
  const url = env('HULY_URL')
  const token = env('HULY_TOKEN')
  const workspace = env('HULY_WORKSPACE')
  return connectRest(url, { token, workspace })
}

export async function getWorkspaceInfo(): Promise<{ info: any; config: any }> {
  const url = env('HULY_URL')
  const token = env('HULY_TOKEN')
  const workspace = env('HULY_WORKSPACE')
  const config = await loadServerConfig(url)
  const info = await getWorkspaceToken(url, { token, workspace }, config)
  return { info, config }
}

export async function getOpsClient(): Promise<any> {
  const { info } = await getWorkspaceInfo()
  const endpoint = info.endpoint.replace('ws', 'http')
  return createRestTxOperations(endpoint, info.workspaceId, info.token)
}
