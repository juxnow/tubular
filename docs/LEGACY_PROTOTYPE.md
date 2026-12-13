# The earlier Tubular prototype

This page describes the earlier prototype using the current API names. Tubular TypeScript reuses its kernel through the [governed typed capability path](GOVERNED_RUNTIME.md). For the private prototype names, see the [migration guide](MIGRATING_0_0_0.md). The proposal-only stdio demo still cannot execute effects.

**Shared context. Bounded agency. Ready for the tubes.**

The prototype combines an in-memory runtime with an experimental [Ouroboros contract](OUROBOROS_CONTRACT.md). The contract describes capabilities, resources, context, authority, effects, execution semantics, and lifecycles independently of the model provider or transport. A projection compiler validates the contract and derives documentation and adapter projections.

## The first working slice

The initial vertical slice proves both a portable semantic description and one bounded runtime path:

1. Author executable validation and explicit portable semantics in the `ContractRegistry`.
2. Compile that registry into a deterministic, content-addressed `OuroborosDefinition`.
3. Validate the manifest's identifiers, references, schemas, authority, effects, and lifecycle semantics.
4. Feed the manifest to the projection compiler to produce a contract catalog, proposal-only MCP descriptors, and documentation-only OpenAPI.
5. Select context sources explicitly and package bounded snapshots into a portable handoff envelope.
6. Bind an agent to the Totally Tubular capability-lease profile.
7. Validate a proposal, apply policy, require exact human approval when declared, and dispatch through a registered adapter.
8. Produce an execution receipt and verify the in-memory audit hash chain.
9. Expose an optional MCP stdio adapter where models can only propose actions and inspect redacted status.

The included adapter writes only to an in-memory workspace. The demo performs no network or filesystem effects.

## Run it

```sh
npm install
npm run check
npm run demo
```

The check command verifies these checked-in artifacts in `docs/generated/`. Use `npm run docs` to regenerate them.

- `ouroboros-manifest.json`: the canonical portable semantic manifest.
- `contracts.json`: Looking Glass's capability catalog projection.
- `mcp-tools.json`: proposal-only MCP descriptor projection for the Totally Tubular profile.
- `openapi.json`: OpenAPI 3.1 documentation for hypothetical HTTP operations.

To start the deliberately non-effecting MCP demonstration server:

```sh
npm run mcp
```

The MCP entrypoint has a short-lived, hardcoded demo binding. It has no approval authority, executor, persistence, credentials, or ability to complete an effect. Proposal-only MCP is one optional Totally Tubular adapter and profile, not a requirement of Ouroboros. See [MCP gateway](MCP_GATEWAY.md) before adapting it.

## Architecture

```text
ContractRegistry
    -> OuroborosDefinition
    -> projection compiler
        -> ouroboros-manifest.json
        -> contracts.json
        -> mcp-tools.json
        -> openapi.json

OuroborosDefinition
    +-> Totally Tubular reference runtime and authority profile
    +-> AAPI-compatible application contracts
    +-> proposal-only MCP adapter
```

The current executable runtime path remains:

```text
Context Manifest -> Action Proposal -> Policy -> Optional Exact Approval
    -> Effect Adapter -> Execution Receipt -> Audit Chain
```

See [Architecture](ARCHITECTURE.md), [Ouroboros contract](OUROBOROS_CONTRACT.md), [Trust model](TRUST_MODEL.md), and [MCP gateway](MCP_GATEWAY.md) for the boundaries behind those flows.

## Implementation status

Implemented and tested now:

- Immutable, bounded context manifests and portable handoff envelopes
- Exact-manifest capability leases with expiry, revocation, effect ceilings, resource scopes, and use budgets
- Canonical runtime contracts with closed input and output validation
- A serializable `OuroborosDefinition` with deterministic normalization, content identity, reference validation, and conformance checks
- Orthogonal state, external-interaction, reversibility, and disclosure semantics
- Ouroboros invocation and outcome envelopes plus an explicit AAPI v0 compatibility adapter
- Exact-digest human approval and policy re-evaluation before dispatch
- Idempotent adapter dispatch, execution receipts, and an in-memory hash-chained audit log
- Proposal-only MCP over stdio with a trusted launcher binding, redacted status, call limits, pending limits, and a 1 MiB transport ceiling
- A projection compiler producing deterministic manifest, contract, MCP, and OpenAPI 3.1 artifacts

Deliberately not claimed yet:

- Durable or distributed persistence
- External identity authentication, secret management, or encrypted context storage
- A production effect adapter or provider integration
- A stable cross-language Ouroboros specification, untrusted-document parser, compatibility analyzer, or projection-fidelity diagnostics
- Production MCP, WebMCP, HTTP, CLI, Discord, or UI bindings generated from the manifest
- An optional operator or approval interface
- Deployment, telemetry, or an HTTP API

## Concepts and current implementation

- **Tubular TypeScript** (`@juxnow/tubular`) is the TypeScript library in **A Tubular Series**. It includes the experimental Totally Tubular runtime profile.
- **Ouroboros** is the planned context arena for one person and their authorized agents. The prototype implements portable capability requirements and host-selected in-memory context manifests.
- **Through the Looking Glass** is the planned portal. The existing projection compiler implements one part of it.
- **AAPI** (Agentic Application Programming Interface) and **MCCP** (Model Context & Convergence Protocol) are technologies. The experiments here do not establish a finished MCCP standard.
- **Serenity** is MJ's planned personal agent.

The software in this standalone repository is covered by the [MIT License](../LICENSE).
