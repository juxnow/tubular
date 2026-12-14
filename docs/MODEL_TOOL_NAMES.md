# Portable function names

Tubular uses one naming policy for native MCP tool names and OpenAPI operation IDs. Choose short camelCase or snake_case names when declaring new tools. The policy keeps compatible names unchanged and normalizes older identifiers at the projection boundary.

External function names begin with an ASCII letter and contain only ASCII letters, digits, and underscores. The default maximum is 64 characters. Dots, hyphens, spaces, and other unsupported character sequences become underscores; leading and trailing underscores are removed when normalization is needed. A result beginning with a digit gains the prefix `tool_`. Names with no remaining ASCII identifier content require an explicit alias. Invalid Unicode is rejected.

Examples of automatic conversion:

```text
findProjects       -> findProjects
projects_find      -> projects_find
projects.find      -> projects_find
projects-find      -> projects_find
123.find           -> tool_123_find
```

The project-search spellings collide if registered in the same catalog. Tubular rejects the entire projection or server construction before registering tools. It never truncates names, appends arbitrary suffixes, or chooses a handler by reversing a normalized string. Provide distinct aliases to resolve a conflict.

## Host-selected client constraints

`ToolNameOptions` supports a smaller length limit, a client-added prefix, and explicit aliases. This is a conservative naming subset, not a guarantee about every current or future model or client. The host must configure any additional client length budget it knows about.

For a runtime containing the canonical tool `projects.find`:

```ts
import type { ToolNameOptions } from "@juxnow/tubular";
import { createTypedMcpServer, projectTypedMcpTools } from "@juxnow/tubular/mcp";

const toolNames: ToolNameOptions = {
  maxLength: 64,
  clientPrefix: "mcp_tubular-projects_",
  aliases: { "projects.find": "search_projects" },
};

const discovery = projectTypedMcpTools(runtime, toolNames);
const server = createTypedMcpServer({ runtime, context, toolNames });
```

Aliases are keyed by exact canonical names and must already satisfy the portable naming rules. Unknown alias keys fail so a typo cannot silently leave a tool unchanged. The maximum must be an integer from 1 through 64. Both the prefix and the exposed name count toward it. A prefix that leaves no room fails.

`clientPrefix` is used for validation only. Tubular does not prepend it to discovery names. For Antigravity, it represents the prefix derived from the server key in the client's configuration, which can differ from the MCP server's display name. The example above budgets for `mcp_tubular-projects_search_projects`, while MCP discovery advertises `search_projects`. The prefix permits ASCII letters, digits, underscores, and hyphens. Change it if you change the client configuration key.

Use the same naming options when generating discovery artifacts and constructing the server. `createTypedMcpToolBindings` exposes each external descriptor together with its canonical name for hosts that need to inspect the mapping. `createToolNameBindings` provides the shared validation and normalization for future adapters.

## Identity and authorization

The adapter routes an external name to the exact canonical runtime identity captured when the server was constructed. Authorization, schemas, handler bindings, proposal digests, and approval continue to use that identity. A model cannot choose an alias to gain authority. Old external spellings are not registered as alternate callable names.

Capability IDs, resource URIs, manifest references, schema property names, and protocol method names are different contracts. This change does not rename them. Canonical catalogs may still contain dotted identifiers; they are not native function definitions. Never feed a canonical catalog directly into a provider's function declaration API. Project it through the applicable adapter.

Typed OpenAPI uses the same policy through `projectTypedOpenApi`'s `toolNames` option. It records the original identity in `x-tubular-tool-name` and preserves existing encoded paths. OpenAPI is still a documentation projection with no HTTP endpoint. Its naming and metadata enforce no authorization.

## Experimental proposal-only adapter

The older gateway exposes these default native names:

```text
tt_propose_workspace_note_append
tt_proposal_status
```

`buildMcpServer` accepts naming options as its third argument. `createMcpToolBindings` and `projectMcpTools` accept them as their second. Alias keys for this adapter use its internal projection source names, shown below. These keys are not exposed function names.

```ts
const toolNames = {
  aliases: {
    "tt.propose.workspace.note.append": "propose_note",
    "tt.proposal.status": "proposal_status",
  },
};
```

The proposal alias still targets the canonical capability `workspace.note.append`. It cannot approve or execute it. Legacy OpenAPI aliases instead use capability IDs. `compileLookingGlass` accepts separate `mcpNames` and `operationNames` options and includes the resulting artifacts in its compilation digest. A changed projection does not change the source Ouroboros digest.

## Updating existing clients

This source revision changes externally visible names that used unsupported punctuation. The project-search example now declares `projects_find`. The proposal-only gateway's former dotted names become the underscore names above. Typed OpenAPI operation IDs now use the shared policy instead of copying canonical names verbatim.

Regenerate checked-in artifacts, rebuild servers, and restart or refresh discovery in clients. Update prompts or integrations that explicitly call an old name. Do not manually edit client schema caches or loosen authorization to work around a rejected identifier. Existing canonical registry identities, leases, and approval bindings remain unchanged.
