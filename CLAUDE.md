## Repo layout

This repo builds a single artifact: the **huly MCP server**, packaged as `mcp/huly.mcpb` for Claude Desktop.

- `mcp/server.ts` — MCP server source. Wires ~130 `huly_*` tools to command implementations in `core/`.
- `mcp/manifest.json` — `.mcpb` bundle manifest. Declares `user_config` for `HULY_URL`, `HULY_TOKEN`, `HULY_WORKSPACE`, `HULY_EMAIL` — Claude Desktop prompts for these at install and injects them as env vars.
- `mcp/huly.mcpb` — packaged bundle, ready to install in Claude Desktop.
- `mcp/claude_desktop_config.example.json` — example for users who prefer manual stdio config over the bundle.
- `core/commands/` — domain commands (one file per spec section).
- `core/lib/` — shared infra: client setup, hcengineering imports, markdown, resolvers, output capture.

Auth is read from `process.env` at server start. Claude Desktop sets these from the install dialog; for `npm run mcp` locally, put them in a `.env` at the repo root (loaded by `core/lib/env.ts`).

## Commands

- `npm run mcp` — run the MCP server from source via `tsx`. Useful for development.
- `npm run bundle` — build `mcp/huly.mcpb` (esbuild → mcpb pack). Reinstall in Claude Desktop after changes.
