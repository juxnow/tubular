# Test scenarios and boundaries

Run the complete delivery gate with:

```sh
npm run check
```

The suite keeps focused contract and security regressions alongside integration tests. It does not yet implement the future migration-driven, fully end-to-end scenario system. There is no database migration runner, provider authentication, durable execution store, or crash-recovery harness in these fixtures.

## Authored contracts, independent expectations

The small project in `test/fixtures/tsconfig.json` contains the actual handlers exercised by the typed runtime and MCP tests. Their schemas come from those TypeScript declarations. Tests must not maintain a parallel handwritten schema for the same handler. Literal expected values and intentionally malformed schemas remain appropriate assertions and negative cases; they are independent checks of the compiler and validator.

Compile a project once per fixture revision. The compiler API exposes an explicitly scoped snapshot:

```ts
import { createSchemaCompiler } from "@juxnow/tubular/compiler";

const compiler = createSchemaCompiler({
  tsconfigPath: "tsconfig.tools.json",
  entryFile: "tools.ts",
});
const schemas = compiler.compileTools(["search"]);
const bindings = compiler.compileBindings(["search"], "generated/bindings.ts");
```

Creation performs TypeScript diagnostics with checking enabled and requires strict nullability, including TypeScript 6's implicit strict default. Reusing the snapshot avoids rebuilding the program and deriving the same tool selection again. Returned schemas are independent copies. Changes to source files require a new snapshot. There is no global cache or automatic invalidation. A caller may provide a read-only `CompilerFileSystem`, including its standard-library entry path; paths and diagnostics resolve against that host's current directory, and the compiler returns artifacts without emitting files. This host is trusted build infrastructure, not an authority source for runtime tool calls.

## In-memory generation and explicit revisions

`compilerProject` creates a private virtual workspace for each scenario. Source, configuration, and generated artifacts live in memory. Only installed TypeScript standard-library declarations are read from disk. Its configurations require an explicit file list; the fixture adapter does not implement glob expansion or a package manager. The default production filesystem retains TypeScript's normal project discovery.

`generationScenario` loads the authored greeting handler and supplies named revisions for input renaming and implementation-only changes. A migration requires the complete expected predecessor text, so applying a revision twice or to the wrong source fails. Tests assert successful generation, drift detection, source protection, missing artifacts, and the absence of writes during check mode. They do not spawn processes, create temporary directories, or mutate physical files.

These source revisions are a foundation for controlled fixture evolution, not a claim that application data migrations have been designed. Add domain-specific migration preconditions when that architecture exists; do not silently accept arbitrary fixture overwrites.

## Seeded domain data

`scenarios.ts` samples synthetic display names, workspace labels, allowed query terms, category filters, correlation UUIDs, and decimal provider identifiers. Provider records preserve message-to-channel-to-guild relationships. The catalog implementation produces the Ouroboros references used by the fixtures. Compatibility tests exercise envelope translation. They do not establish authentication, execute legacy capabilities, or validate their membership in the referenced catalog.

Regression seeds are explicit and appear in test names. Sampling scales the full random word instead of selecting its low bits, avoiding the short cycles that otherwise repeat boolean and four-value choices at fixed call strides. Runtime and MCP scenarios use the same source-derived constraints, and negative cases change one field or authority claim at a time. Optional fields stay omitted when testing handler defaults. Each factory call returns new mutable request data; authorization comes from separately supplied host context.

Replay a seeded integration case with:

```sh
npm test -- test/documentation.test.ts -t 'seed 42'
```

This is bounded, repeatable sampling of meaningful values, not unconstrained fuzzing or exhaustive property coverage. Add a failing seed to the regression corpus when expanding scenario coverage. Keep schema expectations independent of the data factory so a factory mistake cannot define its own success criteria.

## Real package boundary

`npm run consumer:check` packs the library into a temporary consumer workspace, invokes the built CLI, compiles generated bindings, executes the runtime, and verifies handler protection and drift failure. Filesystem writes are intrinsic to that package-installation boundary. This separate check exercises the Node adapter that in-memory pipeline tests cannot verify. It uses lockfile-installed dependencies offline, not a fresh dependency resolution or an external provider.

It also copies the authored `examples/hello` MCP host, handler, and verification client into that temporary workspace, generates fresh bindings through the packed CLI, and compiles against public package exports. The client then starts a real stdio child process and verifies discovery, schema validation, host denial, successful and concurrent calls, and shutdown. No duplicate handwritten tool schema is used. Each subprocess command has a bounded timeout; this process integration stays outside the fast in-memory Vitest pipeline tests.

`npm run example:mcp:check` checks the source example's artifact drift and runs the same transport verification before the packed-consumer check. These checks use synthetic host-selected project data and do not certify any third-party MCP application's UI, production authentication, or durable effects.

The example also checks Antigravity's complete `mcp_<serverName>_<toolName>` identifier constraint against the discovered tool name. This catches client rejection of dotted names even when a standard MCP client accepts the server. A live Antigravity discovery and call remain separate integration checks.

Naming regressions cover preserved valid names, normalization, collisions, explicit aliases, malformed Unicode, and client-prefix length budgets. In-memory MCP exchanges verify that normalized and aliased calls still reach the exact canonical runtime authorization and kernel proposal path. OpenAPI and Looking Glass tests verify the same policy in projections and retain source identity through alias changes.

The default Vitest timeout remains unchanged. Diagnose unnecessary project compilation, subprocesses, and shared resources before considering a larger timeout. Use the same worker count when comparing local runs:

```sh
npm test -- --maxWorkers=2 --reporter=verbose
```

Local timing does not certify the remote runner. The GitHub job still needs to run against the changed revision.
