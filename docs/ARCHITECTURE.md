# Architecture

**Tubular TypeScript** (`@juxnow/tubular`) is the TypeScript library in **A Tubular Series**. AAPI means Agentic Application Programming Interface. MCCP means Model Context & Convergence Protocol. Both are technologies. The MCCP specification remains unfinished.

**Ouroboros** is the vision for one person's context arena across authorized agents. The person chooses what to carry forward as their perspective changes. This library implements a portable contract for declaring context requirements and an in-memory way for a host to select context. A shared, persistent store where multiple agents can contribute updates atomically remains future work.

**Through the Looking Glass** is the envisioned portal. The projection compiler implements one part of it. **Serenity** is MJ's planned personal agent.

## Typed capabilities

```text
TypeScript handler and models
  -> schema compiler + generated direct-import binding
  -> capability definition and immutable schemas
       -> read-only runtime with host authorization
       -> governed runtime -> existing kernel -> trusted handler
  -> capability manifest, OpenAPI projection, MCP tools
```

The governed runtime creates canonical kernel contracts from those definitions, reusing schema validation, resource policy, exact approval, execution rechecks, receipts, and audit. Host-created sessions select identity, leases, and sealed context. It is an implemented in-memory integration, with limitations documented in [GOVERNED_RUNTIME.md](GOVERNED_RUNTIME.md).

## Which manifest do I need?

| Question | Representation | How to obtain it |
| --- | --- | --- |
| What typed tools can a client discover? | Typed capability manifest with schemas and runtime metadata | Call `projectCapabilityManifest` on a typed catalog. |
| What does the experimental portable contract require? | `OuroborosDefinition` with capabilities, context slots, authority schemes, effects, and lifecycles | Call `ouroborosFromRegistry` on a reviewed kernel registry. |
| Which sources did the host select for this principal and purpose? | `ContextManifest` with bounded snapshots and omissions | Call `buildContextManifest` with the trusted host's selection. |

The kernel checks the exact **context manifest** digest against the lease. The other two representations describe capabilities. Neither can stand in for a host's selection. See the [Ouroboros contract](OUROBOROS_CONTRACT.md) for the experimental vocabulary and its limits.

## Layering and dependency direction

```text
ContractRegistry
  executable validation and resource binding used by this TypeScript runtime
          |
          v
OuroborosDefinition
  canonical portable semantics for capabilities, context, authority, and effects
          |
          v
projection compiler
  validation, compilation, conformance, and projections
          |
          +-> ouroboros-manifest.json
          +-> contracts.json
          +-> mcp-tools.json
          +-> openapi.json

OuroborosDefinition
          +-> in-memory runtime profile
          +-> derived catalog and example adapter projections
```

The `ContractRegistry` owns runtime parsers and trusted resource resolution. Every registered contract must also declare its portable targets, contexts, authority, effects, execution behavior, and lifecycle. `ouroborosFromRegistry` copies those declarations into a normalized `OuroborosDefinition`. The resulting Ouroboros manifest is the canonical portable representation.

The projection compiler passes the manifest reference and exact digest to downstream projectors so their source is inspectable. It must not infer missing semantics from a transport, UI, prompt, or runtime convention.

## Ouroboros protocol layer

`src/ouroboros/definition.ts` describes:

- Scope kinds and resource identity schemas.
- Context selection, provenance, integrity, binding, classification, disclosure, and omission semantics.
- Composable authority evidence schemes.
- Orthogonal state interaction, external interaction, reversibility, and disclosure effects.
- Capability inputs, outputs, errors, targets, context requirements, authority, effects, and execution guarantees.
- Capability-specific lifecycle state machines.
- Required and optional namespaced extensions.

The definition is pure JSON-compatible data. It contains no runtime handler, SDK object, network route, command name, live credential, or executable policy function. Deterministic normalization produces a SHA-256 digest and content-derived Ouroboros ID.

`src/ouroboros/messages.ts` implements the current v0 invocation and outcome envelopes. `src/ouroboros/aapi-v0.ts` demonstrates explicit conversion between an AAPI v0 domain shape and those envelopes, including rejection when a conversion would be lossy.

## Looking Glass compiler layer

`src/looking-glass/compiler.ts` verifies Ouroboros integrity and emits one content-addressed compilation containing:

- A reference to the exact source Ouroboros manifest.
- A capability catalog projection.
- A proposal-only MCP descriptor projection for the Totally Tubular profile.
- An OpenAPI 3.1 document for hypothetical HTTP operations.
- A digest covering the complete compilation.

The documentation build writes:

- `docs/generated/ouroboros-manifest.json`
- `docs/generated/contracts.json`
- `docs/generated/mcp-tools.json`
- `docs/generated/openapi.json`

The OpenAPI artifact lists no servers and marks every synthetic operation with `x-documentation-projection: true` and `x-network-endpoint: false`. The `x-ouroboros-source` and `x-ouroboros-capability` extensions describe the source and its requirements. They install no endpoint and enforce no policy.

The current compiler does not yet provide a generic binding language, a projection plugin interface, automated compatibility analysis, or machine-readable loss diagnostics. Those remain explicit v0 limitations.

## Totally Tubular reference-runtime planes

The following planes describe Totally Tubular's implementation profile. They do not define universal Ouroboros architecture.

### Context building blocks

Tubular implements part of **Ouroboros** through in-memory snapshots of sources the host explicitly selects. Every snapshot records its classification, disclosure policy, byte length, digest, capture time, and provenance. A manifest records which requested sources were included or omitted.

### Executable contract plane

The runtime registry owns trusted input and output parsers plus resource resolution. Each contract also carries the semantic metadata that the runtime code alone cannot prove. The registry produces the portable Ouroboros manifest before Looking Glass creates documentation and adapter projections.

### Authority plane

An authority lease grants a named subject specific tools over specific resource patterns for a limited time and number of uses. A lease sets the maximum permitted effect class and binds the exact context manifest digests that may support an action. Exact-human approval is an additional authority scheme for contracts that require it.

These are Totally Tubular profile choices. Ouroboros permits other declared authority schemes while preserving the rule that prompt content does not grant authority.

### Execution plane

The runtime turns a validated request into an immutable action proposal. Policy evaluation denies it, allows it, or produces an approval challenge. When required, approval binds the exact proposal digest. The kernel rechecks policy immediately before execution and invokes only the adapter registered for that capability.

The reference `proposal-execution` lifecycle is one lifecycle described by the Ouroboros manifest. Other compatible capabilities may declare different lifecycles.

### Audit plane

Policy decisions, approval events, execution attempts, and receipts are chained by SHA-256. Verification recomputes the in-memory chain and reports the first invalid event. This does not yet provide durable, independently anchored audit history.

## Optional MCP adapter and profile

The executable MCP stdio server is a narrow adapter over the Totally Tubular runtime. Its trusted launcher fixes the principal, lease, and context manifest before a model request arrives. Models can create a proposal through `tt_propose_<normalized-capability-id>` or inspect their own redacted proposal through `tt_proposal_status`.

Proposal-only behavior and the `tt_` prefix are not canonical Ouroboros semantics. They are choices made by this MCP projector and runtime adapter. External names follow the shared [portable naming policy](MODEL_TOOL_NAMES.md) while dispatch retains the exact canonical capability identity. Another MCP binding could safely expose a non-effecting capability directly if it preserves the manifest's declared authority, effects, and execution guarantees.

Approval, execution, lease issuance, context registration, revocation, audit mutation, and raw state export remain absent from this model-facing wire surface. See [MCP_GATEWAY.md](MCP_GATEWAY.md) for that adapter's exact boundary.

## Trust boundary

```text
UNTRUSTED                                         TRUSTED

model output                                      Ouroboros manifest
agent plans           invocation or proposal     runtime validators
adapter input     ----------------------->        policy and authority
external context                                  effect dispatch
                                                   outcome evidence
```

The model-facing gateway never receives an authority object, effect executor, unrestricted shell, or implicit permission merely because a capability exists. Context snapshots may contain selected raw content. A trusted caller must classify and filter sources before building a manifest.

At the protocol layer, a digest proves deterministic self-consistency, not authenticated authorship. At the runtime layer, object-capability identity is an in-process authority mechanism, not external user authentication.

## AAPI and adapter boundary

AAPI is the Agentic Application Programming Interface technology and architectural approach. In this prototype, domain capabilities remain independent of Discord, MCP, HTTP, a model provider, or database row types. The compatibility adapter translates the implemented AAPI v0 shapes into Ouroboros invocations and translates supported outcomes back.

The same dependency rule applies to every adapter:

```text
adapter input -> canonical capability invocation -> application/runtime ports
application outcome -> adapter-specific rendering
```

Never reverse that dependency by making the canonical capability accept Discord objects, MCP request types, HTTP controller types, UI state, or provider SDK responses.
