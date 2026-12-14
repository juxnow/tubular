<p align="center">
  <img src="https://raw.githubusercontent.com/juxnow/tubular/mainframe/assets/brand/logo/tubular-logo-960.png" alt="Tubular" width="480">
</p>
<h6 style="text-align: center;">√Travesty ?= <br>
...traversable && totally TRUCKIN' Tubular, dude ✌︎㋡</h6>

# Tubular TypeScript

**Declare an agent tool once.** Tubular derives JSON Schema, runtime validation, MCP tools, and OpenAPI 3.1 documentation from the same TypeScript handler and models. Your host chooses the context and decides what the tool can do.

**Experimental developer release.** Version 0.0.1 is [available on npm](https://www.npmjs.com/package/@juxnow/tubular). Start with the read-only runtime and host authorization. The governed runtime adds in-process policy checks, exact approvals, and execution receipts; authentication and durable recovery remain host responsibilities. APIs and experimental wire formats may change during 0.0.x. See [compatibility and support](https://github.com/juxnow/tubular/blob/mainframe/CONTRIBUTING.md#compatibility-and-support), [release notes](https://github.com/juxnow/tubular/blob/mainframe/CHANGELOG.md), and [security reporting](https://github.com/juxnow/tubular/blob/mainframe/SECURITY.md).

## Install

Use Node.js 24 or newer and ES modules. Install the published package in a new project:

```sh
npm init -y
npm pkg set type=module
npm install @juxnow/tubular@0.0.1
npm install --save-dev typescript@6 @types/node@24
mkdir -p src generated
```

[Declare your first tool](#declare-a-capability) or explore the [governed example](https://github.com/juxnow/tubular/tree/mainframe/examples/governed). The package exposes the runtime at `@juxnow/tubular`, compiler APIs at `@juxnow/tubular/compiler`, and the MCP adapter at `@juxnow/tubular/mcp`.

## Try the example

Requirements: Node.js 24 or newer and npm. From a source checkout:

```sh
npm ci
npm run example
npm run example:governed
npm run example:mcp
```

The hello example retains the original read-only API. The governed example generates a binding from `examples/governed/tools.ts`, denies an out-of-scope request, requires exact approval, executes an in-memory write, replays its receipt without repeating the write, and verifies the audit chain. Its human review is explicitly simulated. No model provider or network service is required.

The MCP example runs the documented project-search handler through a real stdio client and server, including host denial and malformed-input checks. See the [MCP quickstart](https://github.com/juxnow/tubular/tree/mainframe/examples/hello#project-search-through-mcp) for client configuration and the standalone package setup.

## Working on Tubular ∴

| Command | What it does |
| --- | --- |
| `npm run build` | Build the library. |
| `npm test` | Run the tests. |
| `npm run docs:check` | Check source documentation and generated contracts. |
| `npm run docs` | Regenerate the contract artifacts. |
| `npm run check` | Run the full project check. |
| `npm run example` | Build and run the read-only example. |
| `npm run example:governed` | Build and run the governed example. |
| `npm run example:mcp` | Build and verify the typed MCP stdio example. |
| `npm run example:mcp:build` | Build the MCP example for a local client to launch. |
| `npm run example:mcp:check` | Check binding drift and exercise the stdio server. |

`docs` regenerates checked-in documentation. The examples build and regenerate example files; `docs:check` checks documentation without rewriting it.

Tests compile focused handler fixtures, use seeded domain data, and exercise generation in memory. A separate packed-consumer check runs the real CLI and filesystem boundary. The broader migration-driven end-to-end scenario framework remains future work. See [test scenarios and boundaries](https://github.com/juxnow/tubular/blob/mainframe/docs/TESTING.md).

GitHub Actions runs the full check for pull requests and pushes to `mainframe`. New revisions cancel superseded runs on the same PR; separate `mainframe` pushes retain their own runs.

Moving from a private prototype? Read the [0.0.0 migration notes](https://github.com/juxnow/tubular/blob/mainframe/docs/MIGRATING_0_0_0.md) before changing imports or exchanging messages. Ouroboros uses new wire names and digests. Context v2 binds each snapshot to its captured metadata. Rebuild context manifests, handoffs, and leases from trusted sources.

## Declare a capability

Save this [hello example](https://github.com/juxnow/tubular/blob/mainframe/examples/hello/tools.ts) in `src/tools.ts`. It declares the types, documentation, constraints, and handler together.

```ts
/** Case-insensitive search over the project names explicitly supplied by the host. */
export interface ProjectQuery {
  /**
   * Text to find within a project name; empty searches are rejected.
   * @minLength 1
   * @maxLength 100
   * @example "tubular"
   */
  query: string;
  /**
   * Maximum returned matches. Omission uses the handler's limit of 10.
   * @isInt
   * @minimum 1
   * @maximum 100
   * @default 10
   * @example 5
   */
  limit?: number;
}

/** Matching names in the host's original order; an empty list is a successful search. */
export interface ProjectMatches {
  /** Names within the selected host context. No project metadata is fetched. */
  projects: string[];
}

/** Trusted host selection. Model arguments cannot extend this list or select another tenant. */
export interface WorkspaceContext {
  /** Project names the host has already authorized the current session to inspect. */
  projects: readonly string[];
}

/**
 * Find projects in the selected workspace without fetching additional context.
 * @tubular
 * @summary Find projects
 * @example {"query":"tubular","limit":5}
 * @returns Matching project names, capped by the requested limit.
 */
export function findProjects(input: ProjectQuery, context: WorkspaceContext): ProjectMatches {
  const query = input.query.toLowerCase();
  return {
    projects: context.projects
      .filter((name) => name.toLowerCase().includes(query))
      .slice(0, input.limit ?? 10),
  };
}
```

Interface and property prose becomes schema descriptions. Function prose, summaries, examples, and return descriptions flow into capability metadata and the relevant MCP and OpenAPI projections. Supported constraints are enforced by runtime validation. Defaults are documentation only; the handler above applies the limit when it is omitted. Unsupported or ambiguous annotations fail clearly. See [source documentation and generated contracts](https://github.com/juxnow/tubular/blob/mainframe/docs/SOURCE_CONTRACTS.md).

Save this focused generation project as `tsconfig.tools.json`. Keeping application code and generated imports out of this project allows generation from a clean checkout.

```json
{
  "compilerOptions": {
    "target": "ES2023",
    "module": "NodeNext",
    "strict": true,
    "types": ["node"]
  },
  "files": ["src/tools.ts"]
}
```

Use the installed CLI. Entry paths are relative to the project file. Output paths are relative to the current directory.

```sh
npm exec -- tubular generate --project tsconfig.tools.json --entry src/tools.ts --out generated/schemas.json --bindings generated/tools.ts
```

Use `--functions findProjects,otherTool` to select named exported functions explicitly instead of using `@tubular`. The first argument becomes the model-facing input schema; the return type, including an awaited `Promise`, becomes the output schema. An optional second argument belongs to the trusted host and is never part of the input schema.

The compiler supports closed objects, structural object intersections, required and optional properties, mutable and readonly arrays, JSON primitives, literal types, and unions of supported types. Unsupported constructs, such as recursive types, `any`, index signatures, tuples, primitive brands, and explicit function `this` parameters, fail compilation. Tool inputs must have a top-level object schema. MCP outputs may be objects or unions containing only object alternatives. The compiler checks the TypeScript project before generating and preserves TypeScript 6's default strict checking. Explicitly disabling strict null checking is rejected because it would erase nullability. These are JSON contracts: optional properties may be omitted, but explicit JavaScript `undefined` is not JSON.

Use the same generation arguments with `--check` in CI. It compares exact UTF-8 artifact bytes without rewriting files: BOMs, UTF-16 encoding, line-ending changes, missing artifacts, and source or binding drift fail the check. Other filesystem read failures remain errors.

```sh
npm exec -- tubular generate --project tsconfig.tools.json --entry src/tools.ts --out generated/schemas.json --bindings generated/tools.ts --check
```

For compiler API integrations, `createSchemaCompiler` checks one project snapshot and reuses tool-schema derivations for matching export selections. Returned schemas are independent copies; create a new snapshot after changing source. An explicit `CompilerFileSystem` controls project reads, standard-library paths, and diagnostic locations. The default Node filesystem is initialized on demand and resolves each new snapshot against the current working directory. These host boundaries do not establish browser or Worker compatibility.

## Run and expose it

The generated TypeScript module imports the intended handler directly and captures its schemas and source metadata in a factory. Choose the public name and effect at the host boundary; a description override is optional. The factory keeps the original handler and schema together. Save the host code in `src/run.ts`.

```ts
import { createToolRuntime } from "@juxnow/tubular";
import { findProjects } from "../generated/tools.js";

const runtime = createToolRuntime({
  definitions: [
    findProjects({
      name: "projects_find",
      effect: "read",
    }),
  ],
  authorize: ({ tool, context }) =>
    tool.effect === "read" && context.projects.length > 0 ? "ALLOW" : "DENY",
});

const context = { projects: ["Tony context plane", "Tubular"] };
const result = await runtime.invoke("projects_find", { query: "tony" }, context);
console.log(result);
```

Compile the application separately with this `tsconfig.json`. The imports pull in the generated binding and its source handler.

```json
{
  "extends": "./tsconfig.tools.json",
  "compilerOptions": { "rootDir": ".", "outDir": "build" },
  "files": ["src/run.ts"]
}
```

Run the tool and look for a successful result containing “Tony context plane”.

```sh
npm exec -- tsc -p tsconfig.json
node build/src/run.js
```

This lightweight runtime remains read-only, with a mandatory host authorization callback. Its `ASK` result alone is not an approval workflow and it has no kernel audit. Non-read effects return `kernel_required`. Use the governed runtime below for leases, exact approval, audit, and effectful execution. In either path, a `read` classification is a trusted developer declaration; TypeScript cannot prove purity. Output validation runs after the handler and cannot undo side effects.

Generated bindings include the entry path, export name, and a SHA-256 fingerprint of local project sources, generated schemas, and compiler version. `--check` detects implementation-only changes as well as schema drift. It also detects edited generated bindings without rewriting them. The fingerprint is build provenance, not authentication or runtime code attestation. Keep the generation project focused on capability sources, typecheck generated bindings with the application, and run the exact generation command with `--check` in CI. The original `defineTool` plus schema-map API remains available for compatibility; it still relies on manual name pairing.

## Governed execution

Use `createGovernedToolRuntime` with generated definitions whose handlers accept `GovernedToolContext`. Each definition supplies a trusted resource resolver. Non-read tools default to `exact-human` approval; an explicit `approval: "none"` still requires a valid lease and all kernel policy checks.

The host registers issuer, context-registration, and approval authority objects when constructing the runtime. It selects and classifies context with provenance, issues a scoped lease binding the manifest digest, and opens an opaque session. The model supplies only capability arguments. `propose` validates the input and returns an exact proposal and approval challenge. The host reviews that proposal, calls the kernel's approval method with its authority object, and calls `execute` with the original proposal ID and session. Execution rechecks policy and approval, validates the handler result, and produces a receipt and audit events. See the complete [host example](https://github.com/juxnow/tubular/blob/mainframe/examples/governed/run.ts) and [governed runtime contract](https://github.com/juxnow/tubular/blob/mainframe/docs/GOVERNED_RUNTIME.md).

`invoke` offers adapter convenience: an approval-required proposal returns `ask` with a proposal ID and digest, and an approval-free proposal executes through the same kernel. Only the host control surface can approve or resume. Keep the runtime's raw kernel and authority objects out of model access.

The current integration enforces canonical workspace resource scopes. State, deduplication, approvals, and audit are in memory. Restart recovery, authenticated human review, generalized resource policies, and durable effect reconciliation are unfinished. Do not infer those properties from a passing demo.

For the read-only runtime above, bind the same runtime and its host-selected context to MCP:

```ts
import { createTypedMcpServer } from "@juxnow/tubular/mcp";
import { serveStdio, StdioServerTransport } from "@modelcontextprotocol/server/stdio";

const handle = serveStdio(() => createTypedMcpServer({ runtime, context }), {
  transport: new StdioServerTransport(process.stdin, process.stdout, {
    maxBufferSize: 1_048_576,
  }),
  onerror: () => console.error("MCP transport error"),
});
process.once("SIGTERM", () => { void handle.close(); });
process.once("SIGINT", () => { void handle.close(); });
```

This host imports `@modelcontextprotocol/server/stdio` directly, so declare `@modelcontextprotocol/server@2.4.0` as an application dependency. Keep standard output exclusively for MCP traffic. The [complete launcher](https://github.com/juxnow/tubular/blob/mainframe/examples/hello/mcp-server.ts) includes startup and shutdown error handling. Configure clients to launch its compiled file directly, not a build script. This local read-only example is separate from the older proposal-only `npm run mcp` demo.

Use short camelCase or snake_case tool names. Both MCP adapters and OpenAPI operation IDs share a portable naming policy: an ASCII letter followed by letters, digits, or underscores, at most 64 characters. Existing dotted identifiers are normalized at the adapter boundary; authorization still uses their exact canonical identity. Collisions and overlong names fail before exposure. Hosts can supply aliases and reserve space for client-added prefixes. See [portable function names and migration](https://github.com/juxnow/tubular/blob/mainframe/docs/MODEL_TOOL_NAMES.md).

The same catalog can drive other consumers:

```ts
import { projectCapabilityManifest, projectTypedOpenApi } from "@juxnow/tubular";

const catalog = projectCapabilityManifest(runtime, { name: "projects" });
const openapi = projectTypedOpenApi(runtime, { title: "Projects", version: "0.0.1" });
```

The OpenAPI projection describes a possible HTTP interface; it does not provide an HTTP server or policy enforcement for one.

For the governed runtime, pass an opaque session as the MCP context. The MCP adapter returns a proposal reference for `ask`, without exposing approval, execution, leases, or context contents as tools. An approval-free capability can execute through the kernel. HTTP authentication, input/request limits, bearer-token audience validation where applicable, and session lifecycle are host transport responsibilities; this package does not start an HTTP endpoint or configure those protections for you.

## Inspect the experimental Ouroboros contract

The typed catalog above describes the tools registered by your host. This separate example uses Tubular's built-in reference registry for `workspace.note.append`. It shows how to check what a proposal would require without loading personal context or running the tool.

```ts
import { compileLookingGlass, createDefaultOuroboros } from "@juxnow/tubular";

const definition = createDefaultOuroboros();
const projections = compileLookingGlass(definition);
console.log(projections.sourceOuroboros.digest === definition.digest);
console.log(definition.capabilities.map(({ id, contexts, authority }) => ({ id, contexts, authority })));
```

`compileLookingGlass` checks the definition's integrity. The digest identifies the contract. It cannot authenticate a user, select their context, or grant a lease. See the [three kinds of manifest](https://github.com/juxnow/tubular/blob/mainframe/docs/ARCHITECTURE.md#which-manifest-do-i-need) for how discovery and execution fit together.

## What's included

- A TypeScript compiler API and `tubular` CLI for deriving a bounded JSON Schema subset, documentation, and supported validation constraints from named functions and types.
- Direct generated handler bindings, source provenance, reusable compiler snapshots, and byte-exact checks that never rewrite artifacts.
- A schema validator, a read-only runtime, and an in-memory governed runtime connected to the existing kernel.
- An MCP SDK adapter with tool discovery and actual calls through that runtime.
- Capability manifest and OpenAPI 3.1 contract projections from the same runtime descriptors. The OpenAPI document does not itself run an HTTP server.
- The earlier experimental protocol vocabulary, proposal-only gateway and projections, plus the kernel now reused by the governed typed path. See [the prototype notes](https://github.com/juxnow/tubular/blob/mainframe/docs/LEGACY_PROTOTYPE.md) and [trust model](https://github.com/juxnow/tubular/blob/mainframe/docs/TRUST_MODEL.md).

`npm run check` runs Biome, the TypeScript source checker, source-documentation coverage, generated-documentation drift and OpenAPI 3.1 validation, typechecking, the build, and tests. It also checks generated example bindings, runs the governed example, and verifies the packed package in an isolated consumer directory. That offline consumer uses the installed dependency versions; it is not a fresh dependency-resolution or cross-platform compatibility claim.

## License

Copyright (c) 2026 Meghan Johnson. Tubular’s software, examples, and documentation are available under the [MIT License](https://github.com/juxnow/tubular/blob/mainframe/LICENSE). The Tubular logo and brand artwork are excluded from this grant and from the npm distribution.

## Technology should meet you where you are.

Too many tools ask people to adapt to them: learn another interface, repeat the same story, remember where everything lives, and somehow make it all work together. What if your tools could meet you with the context you choose, so you could spend less energy translating yourself and more on what you actually want to do?

Your experiences, your preferences, your work, and your perspective matter. Some context belongs to you alone. Some you choose to share. Technology should help you draw that line.

## A Tubular Series ∴

The internet is a series of tubes. My contribution is **A Tubular Series**.

**Tubular** is the family of developer libraries I want to build in each language's own idiom. This package is the TypeScript implementation. The idea is to let people declare capabilities in the language they already use. Agreement between implementations will take shared contracts and conformance tests.

**Kaleidoscope** is the larger suite I envision. Here's how the pieces fit together.

- **Ouroboros** is one person's context arena across the agents they authorize. As you take in a new perspective, you choose what to carry forward and what to shed. Its [experimental contract](https://github.com/juxnow/tubular/blob/mainframe/docs/OUROBOROS_CONTRACT.md) describes capabilities, context requirements, authority, and effects. Today the host can select and seal context in memory. Shared storage and atomic updates across agents are future work.
- **Through the Looking Glass** is the envisioned portal. The compiler already turns a verified Ouroboros definition into a catalog, proposal-only MCP descriptors, and OpenAPI documentation.
- **Serenity** is the personal agent I envision building on top of the suite.

**AAPI** means Agentic Application Programming Interface. **MCCP** means Model Context & Convergence Protocol. Both are technologies in this work. MCCP remains unfinished. The working MCP adapter uses the separate Model Context Protocol.

## Where the idea came from

[Luke Autry](https://github.com/lukeautry) and the [tsoa contributors](https://github.com/lukeautry/tsoa#philosophy) showed me how much you can get out of a TypeScript declaration when it drives both the API contract and the running code. Tubular grew out of a question I kept asking while using tsoa. What if I could declare a capability once and an agent could discover it, understand its inputs, and propose an action my host could actually review?

Thank you, Luke, and everyone who has contributed to tsoa, for building something that made me want to build something.

It's flower power with a compiler. It's a little bit of skate-park radical, a little bit of software architecture, and a whole lot of care about what travels through the context-delivery lane.

**√(Tone²) = |Tone|.** For a nonnegative Tone, the radical takes you right back to Tone. The tone? Totally tubular.

And because the details matter: **13 ∈ ℙ**, where ℙ is the set of prime numbers. A favorite number and a little signature in the margins.

∴ From [villageAlchemist](https://github.com/villagealchemist), in the JUX universe.

The name nods to the internet's [series-of-tubes video](https://youtu.be/_cZC67wXUTs?si=aCPRfvk6Q9mD_2Sj). Different tubes; excellent energy.
