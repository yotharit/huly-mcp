// Static imports so esbuild --bundle inlines these CJS packages into the output.
// The createRequire pattern bypasses esbuild's bundler and fails at runtime
// in environments without node_modules (e.g. .mcpb extraction directory).
import * as _apiNs from '@hcengineering/api-client'
import * as _collabNs from '@hcengineering/collaborator-client'
import * as _mdNs from '@hcengineering/text-markdown'

type ApiClient = {
  connectRest: (url: string, opts: { token: string; workspace: string }) => Promise<any>
  createRestTxOperations: (endpoint: string, workspaceId: string, token: string) => Promise<any>
  getWorkspaceToken: (url: string, opts: { token: string; workspace: string }, config: any) => Promise<any>
  loadServerConfig: (url: string) => Promise<any>
}
type CollabClient = {
  getClient: (workspaceId: string, token: string, url: string) => any
}
type MdLib = {
  markdownToMarkup: (md: string) => any
}

// CJS packages surface differently between runtimes: tsx exposes the cjs exports
// under `.default`, while esbuild's `__toESM` flattens them onto the namespace.
// Pick whichever side actually has the functions.
function pick<T>(ns: any): T {
  return (ns?.connectRest || ns?.getClient || ns?.markdownToMarkup) ? ns : (ns?.default ?? ns)
}
const _api = pick<ApiClient>(_apiNs)
const _collab = pick<CollabClient>(_collabNs)
const _md = pick<MdLib>(_mdNs)

export const connectRest = _api.connectRest
export const createRestTxOperations = _api.createRestTxOperations
export const getWorkspaceToken = _api.getWorkspaceToken
export const loadServerConfig = _api.loadServerConfig
export const collabGetClient = _collab.getClient
export const markdownToMarkup = _md.markdownToMarkup
