# Project search through MCP

This example exposes the documented `findProjects` handler as the native MCP
tool `projects_find`. The launcher selects three synthetic project names and
permits read access. Tool arguments can filter that selection; they cannot add
projects or change authorization.

The shared [naming policy](../../docs/MODEL_TOOL_NAMES.md) validates every exposed
function name. This host also reserves space for the client-added
`mcp_tubular-projects_` prefix. Update `projectToolNames.clientPrefix` when using
a different client prefix or configured server key.

## Build and verify

From a Tubular source checkout with Node.js 24 or newer:

```sh
npm ci
npm run example:mcp
```

This builds Tubular, generates schemas and a direct handler binding from
`tools.ts`, compiles the example, and starts a real MCP client and child server.
It checks discovery, successful searches, input rejection, host denial,
concurrent calls, and process shutdown. It needs no model API key or network
service. The verification client prints a success line and exits.

To rebuild without running the verification client:

```sh
npm run example:mcp:build
```

## Connect your MCP client

Configure a local **stdio** server. Use an absolute path to your Node.js executable
and to the compiled server, so the client's working directory does not matter.
Find the executable path with:

```sh
node -p 'process.execPath'
```

For clients using the `mcpServers` configuration shape, replace both placeholder
paths in this example. Other clients expose the same command and argument fields
in their own settings.

```json
{
  "mcpServers": {
    "tubular-projects": {
      "command": "/absolute/path/to/node",
      "args": ["/absolute/path/to/tubular/examples/hello/build/mcp-server.js"]
    }
  }
}
```

Have the client list tools and call `projects_find` with:

```json
{ "query": "tubular", "limit": 1 }
```

The structured result is:

```json
{ "projects": ["Tubular contracts"] }
```

The client starts the server process. Running the compiled server in a terminal
without a client waits silently for MCP messages. Standard output belongs to the
protocol; diagnostics go to standard error. Do not configure the client to launch
the build command or the verification client, whose normal output would corrupt
the protocol stream.

Add `--deny` as the final launcher argument to exercise a host denial. The tool
remains discoverable but calls return an MCP error with no project results. This
flag is host configuration, not a model argument. Unknown flags fail startup.

## Follow the source

- `tools.ts`: the input/output types, documentation, constraints, and handler.
- `bindings.ts` and `schemas.json`: generated artifacts. Do not edit them by hand.
- `mcp-host.ts`: the trusted context selection, read policy, and native MCP adapter.
- `mcp-server.ts`: stdio transport, a 1 MiB inbound buffer cap, and signal cleanup.
- `verify-mcp.ts`: the actual client/server checks, also run against the packed package.

Generation uses `tsconfig.json`, which includes only the handler. The separate
`tsconfig.mcp.json` compiles the host and client after generation. Check drift
without rewriting artifacts:

```sh
npm run example:mcp:check
```

## Use this in your own package

Copy the authored TypeScript files and both TypeScript configurations into an
ES-module project. Install Tubular and the SDK packages imported directly by the
example. The client dependency is needed only for the verification script.

The naming API is new in this source revision. Until a published release includes
it, create a package from this checkout and install that tarball in the consumer:

```sh
npm pack --pack-destination /absolute/path/to/package-output
```

In the consumer project, replace the tarball path with that generated file:

```sh
npm init -y
npm pkg set type=module
npm install /absolute/path/to/package-output/juxnow-tubular-0.0.0.tgz @modelcontextprotocol/server@2.4.0
npm install --save-dev typescript@6 @types/node@24 @modelcontextprotocol/client@2.4.0
npm exec -- tubular generate --project tsconfig.json --entry tools.ts --out schemas.json --bindings bindings.ts
npm exec -- tsc -p tsconfig.mcp.json
node build/verify-mcp.js
```

For a server-only build, omit `verify-mcp.ts` from the build configuration's
`files` list and omit the client dependency. Generate new bindings in your own
project rather than copying the example's source fingerprint.

## Scope

This is a local, read-only example. It does not authenticate a remote user,
discover personal context, provide human approval, or record kernel audit events.
The host's read classification is a developer promise, not proof of handler
purity. Effectful tools need the governed runtime and its separate host approval
surface. The older root `npm run mcp` command remains the proposal-only kernel
demo; it does not launch this project-search server.

No HTTP endpoint is provided. A future HTTP host needs its own authentication,
session handling, request limits, and applicable token audience checks. The stdio
buffer cap is not a complete resource-isolation boundary.

## Antigravity tool discovery

This example uses an underscore because Antigravity validates the full name
`mcp_<serverName>_<toolName>` against `^[a-zA-Z0-9_-]{1,64}$`. A dotted name such
as the previous `projects.find` can leave the server connected while its tool is
rejected during discovery. The verification client checks this restriction on
the discovered name, including the configured `tubular-projects` server prefix.

After updating an existing checkout, rebuild with `npm run example:mcp:build`
and restart the configured MCP server in the client so it discovers
`projects_find`. Keep the same server command and path. Do not edit generated
client schema caches or loosen tool permissions to repair a name-validation
failure. The handler, generated schemas, selected synthetic context, and host
authorization are unchanged.
