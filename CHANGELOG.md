# Changelog

## Unreleased

- Share defensive JSON inspection between runtime validation, schema capture,
  portable-message construction, and JSON guards. Reject accessors, decorated
  arrays, hidden fields, and non-JSON values without invoking getters or iterators.
- Construct portable messages from detached snapshots and validate scalar and
  reference fields, including correlation identifiers and failure retry flags.
- Reject unsafe legacy AAPI invocation/result data before translating it.
- Cap approval challenges at lease expiry and recheck revocation and remaining
  lease uses before granting approval. Execution continues to recheck policy.
- Clarify publication status, experimental compatibility, and security reporting.
  Put the working library instructions ahead of the ecosystem story and add a
  minimal bug-report template.

These changes are not yet published. Valid ordinary JSON message shapes are
unchanged. Calls that relied on malformed values, explicit undefined, or accessors
now fail. Approval may be refused when its lease becomes invalid before review,
even when the original challenge was previously usable.

## 0.0.0

First public MIT-licensed TypeScript package. Includes TypeScript schema
generation, direct handler bindings and drift checks, read-only host-authorized
execution, an experimental governed runtime, native MCP tools, and OpenAPI 3.1
documentation projections. Requires Node.js 24 or newer and ES modules.

The governed runtime is process-local. Authentication, durable recovery, HTTP
hosting, and shared multi-agent context storage remain host or future work.
