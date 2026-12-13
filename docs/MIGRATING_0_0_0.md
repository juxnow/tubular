# Moving from the private prototypes to Tubular TypeScript 0.0.0

`@juxnow/tubular@0.0.0` establishes a fresh public baseline under the [MIT License](../LICENSE). The private `0.1.0` and `0.2.0` prototypes used different contract identities. There is no in-place upgrade. A dependency range targeting either private version will not select `0.0.0`. Point the consuming project at the new version or its local tarball explicitly and refresh its lockfile.

The [Ouroboros contract](OUROBOROS_CONTRACT.md) now describes capabilities and their context requirements as part of one person's context arena. Both the contract and its protocol vocabulary remain experimental. MCCP is still unfinished.

## Source and wire names

Update imports and consumers together. There are no compatibility aliases for the former public names or wire keys.

| Private 0.1.0 | Private 0.2.0 | Public baseline 0.0.0 |
| --- | --- | --- |
| `PortAuthority*`, `*PortAuthority*`, `PORT_AUTHORITY_*` | `Perspective*`, `*Perspective*`, `PERSPECTIVE_*` | `Ouroboros*`, `*Ouroboros*`, `OUROBOROS_*` |
| `portAuthorityFromRegistry`, `createDefaultPortAuthority` | `perspectiveFromRegistry`, `createDefaultPerspective` | `ouroborosFromRegistry`, `createDefaultOuroboros` |
| `compileSecondService`, `SecondServiceCompilation` | `compileLookingGlass`, `LookingGlassCompilation` | `compileLookingGlass`, `LookingGlassCompilation` |
| `port-authority/v0` | `perspective/v0` | `ouroboros/v0` |
| `port-authority.invocation/v0`, `port-authority.outcome/v0` | `perspective.invocation/v0`, `perspective.outcome/v0` | `ouroboros.invocation/v0`, `ouroboros.outcome/v0` |
| `port_authority_` ID prefix | `perspective_` | `ouroboros_` |
| Message field `portAuthority` | `perspective` | `ouroboros` |
| Compilation and projection field `sourcePortAuthority` | `sourcePerspective` | `sourceOuroboros` |
| `second-service.*` discriminators | `looking-glass.*` | `looking-glass.compilation/v0`, `looking-glass.contract-catalog/v0`, `looking-glass.mcp-tools/v0` |
| `x-port-authority-*` extensions | `x-perspective-*` | `x-ouroboros-source`, `x-ouroboros-capability` |

**The Looking Glass v0 envelope labels are unchanged from the 0.2.0 prototype, but the payloads are incompatible.** A consumer that checks only `protocol` will miss the change from `sourcePerspective` to `sourceOuroboros`. Require the new field, [check the compact reference](OUROBOROS_CONTRACT.md#checking-a-reference) against the expected manifest, and reject stale or mixed envelopes. Update both sides before exchanging artifacts.

## Rebuild context and authority

The context manifest protocol changes from `totally-tubular.context/v1` to `totally-tubular.context/v2`. Individual snapshot IDs now bind the source label, media type, and provenance alongside the existing identity fields. The enclosing context manifest already covered this metadata. Changing any of these fields now changes the snapshot ID as well. Even with identical source content, rebuilding a v1 manifest produces new snapshot IDs and a new manifest digest. The digest also changes if every requested source was omitted because it includes the protocol.

Rebuild host context manifests from trusted sources and issue fresh leases bound to their exact digests. Recreate any active handoffs because they embed the selected context and its digest. Do not patch snapshot IDs, reuse an old lease for a new digest, or accept a digest as proof of who supplied the content. Only the trusted host can reestablish these bindings.

## Rebuild the references

1. Update imports, message producers, consumers, and any readers of generated files. Replace references to `perspective-manifest.json` with `ouroboros-manifest.json`.
2. Regenerate bindings from the application's TypeScript handlers. Rebuild the portable manifest from reviewed declarations and derive its projections again. Use `referenceOuroboros` to form new message references. Editing an old sealed document invalidates its digest.
3. Verify the new contract and review its authority, effect, and context requirements. Keep old receipts and audit records associated with their original digests. Reconcile uncertain outcomes before proposing any effect again.
4. Use a fresh host session with the rebuilt context and lease. Any required human approval must bind the new proposal digest. Old approvals and contract references grant no authority over changed records.

The package and reference manifest start at `0.0.0`. The Ouroboros vocabulary remains v0. The unchanged `workspace.note.append` capability retains version `1.0.0`. The typed capability manifest still has `formatVersion: "0.1.0"`. The typed manifest and MCP server display versions default to the installed package version. Hosts may override those display values.

## Compiler hosts

Custom compiler filesystems must provide the standard-library entry path through `getDefaultLibFileName`. The compiler resolves library dependencies, project files, and diagnostics through that host. The default Node filesystem is now created lazily; `createNodeCompilerFileSystem` is available from the compiler entry point for host composition.

TypeScript 6 enables strict checking by default. Omitting both strictness flags now preserves that default; explicitly disabling strict null checking is still rejected because it would erase contract nullability. See the [TypeScript 6 release notes](https://www.typescriptlang.org/docs/handbook/release-notes/typescript-6-0.html).

Repeated tool-schema selections within a compiler snapshot reuse the derivation and return independent copies. Create a new snapshot when source files change. Relative paths use the current directory at snapshot creation, including after a host changes directories.

CLI artifact checks compare exact UTF-8 bytes. BOMs, UTF-16 encodings, changed line endings, and malformed bytes are drift. A missing artifact is drift; other filesystem read failures remain errors. The internal generation host therefore separates raw artifact reads from TypeScript source-text reads.

Lazy filesystem initialization removes a load-time regression. It does not establish general browser or Worker compatibility: the package still contains Node dependencies, and no browser bundle or Worker adapter is certified by this change.
