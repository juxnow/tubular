import { describe, expect, it } from "vitest";
import packageMetadata from "../package.json" with { type: "json" };
import { createDefaultOuroboros } from "../src/catalog.js";
import { sha256, stableStringify } from "../src/core/json.js";
import {
  type AuthorityRequirement,
  assertOuroborosReference,
  type CapabilityDefinition,
  defineOuroboros,
  OUROBOROS_PROTOCOL,
  type OuroborosDefinition,
  type OuroborosSource,
  ouroborosBody,
  referenceOuroboros,
  verifyOuroborosIntegrity,
} from "../src/ouroboros/definition.js";

/** Recover authoring fields from a sealed fixture for targeted conformance mutations. */
function sourceFromDefinition(definition: OuroborosDefinition): OuroborosSource {
  return {
    name: definition.name,
    version: definition.version,
    title: definition.title,
    description: definition.description,
    scopeKinds: definition.scopeKinds,
    resourceKinds: definition.resourceKinds,
    contextKinds: definition.contextKinds,
    authoritySchemes: definition.authoritySchemes,
    effectKinds: definition.effectKinds,
    lifecycles: definition.lifecycles,
    capabilities: definition.capabilities,
    requiredExtensions: definition.requiredExtensions,
    extensions: definition.extensions,
  };
}

/** Replace one fixture capability while preserving the surrounding portable definition. */
function updateCapability(
  source: OuroborosSource,
  update: (capability: CapabilityDefinition) => CapabilityDefinition,
): OuroborosSource {
  return {
    ...source,
    capabilities: source.capabilities.map((capability) =>
      capability.id === "workspace.note.append" ? update(capability) : capability,
    ),
  };
}

/** Reverse requirement order to verify canonical normalization preserves the digest. */
function reverseAuthority(authority: AuthorityRequirement): AuthorityRequirement {
  if (authority.kind === "none") {
    return { kind: "none" };
  }
  if (authority.kind === "scheme") {
    return {
      kind: "scheme",
      schemeRef: authority.schemeRef,
      claims: authority.claims,
    };
  }
  return {
    kind: authority.kind,
    requirements: [...authority.requirements]
      .reverse()
      .map((requirement) => reverseAuthority(requirement)),
  };
}

/** Reverse fixture collections to test stable portable projection ordering. */
function reverseCapability(capability: CapabilityDefinition): CapabilityDefinition {
  return {
    ...capability,
    errors: [...capability.errors].reverse(),
    targets: [...capability.targets].reverse(),
    contexts: [...capability.contexts].reverse().map((context) => ({
      ...context,
      acceptsKindRefs: [...context.acceptsKindRefs].reverse(),
    })),
    authority: reverseAuthority(capability.authority),
    effects: [...capability.effects].reverse().map((effect) => ({
      ...effect,
      disclosures: [...effect.disclosures].reverse().map((disclosure) => ({
        ...disclosure,
        fields: [...disclosure.fields].reverse(),
      })),
    })),
  };
}

describe("Ouroboros Protocol v0 conformance", () => {
  it("describes the current AAPI capability without transport concerns", () => {
    const ouroboros = createDefaultOuroboros();
    expect(ouroboros.specification).toBe(OUROBOROS_PROTOCOL);
    expect(ouroboros.specification).toBe("ouroboros/v0");
    expect(ouroboros.version).toBe(packageMetadata.version);

    const capability = ouroboros.capabilities.find(
      (candidate) => candidate.id === "workspace.note.append",
    );
    if (capability === undefined) {
      throw new Error("Expected the reference capability");
    }
    expect(capability.version).toBe("1.0.0");
    expect(
      capability.errors.find((error) => error.code === "APPROVAL_REQUIRED")?.retryability,
    ).toBe("conditional");
    expect(capability.inputSchema["additionalProperties"]).toBe(false);
    expect(capability.outputSchema["additionalProperties"]).toBe(false);
    expect(capability.targets).toEqual([
      {
        name: "resource",
        resourceKindRef: "workspace-resource",
        fromInput: "/resource",
        required: true,
      },
    ]);
    expect(capability.contexts).toEqual([
      {
        name: "working-context",
        acceptsKindRefs: ["exact-manifest"],
        required: true,
        minItems: 1,
        maxItems: 64,
        maxBytes: 1_048_576,
      },
    ]);
    expect(capability.effects).toEqual([
      {
        kindRef: "workspace-write",
        occurrence: "guaranteed",
        targetRef: "resource",
        disclosures: [],
      },
    ]);
    expect(capability.execution).toEqual({
      completion: "synchronous",
      idempotency: "invocation-id",
      outcomeEvidence: "receipt-required",
      unknownOutcome: "terminal-reconciliation-required",
    });
    expect(capability.lifecycleRef).toBe("proposal-execution");

    const authority = capability.authority;
    expect(authority.kind).toBe("all-of");
    if (authority.kind !== "all-of") {
      throw new Error("Expected composite authority");
    }
    expect(authority.requirements).toEqual([
      {
        kind: "scheme",
        schemeRef: "exact-human-approval",
        claims: { binds: "proposal-digest" },
      },
      {
        kind: "scheme",
        schemeRef: "capability-lease",
        claims: { exactContextBinding: true },
      },
    ]);
    expect(ouroboros.contextKinds.find((context) => context.id === "exact-manifest")).toMatchObject(
      {
        selection: "explicit",
        provenance: "required",
        integrity: "sha-256",
        binding: "exact-digest",
        recordsOmissions: true,
      },
    );
    expect(
      ouroboros.authoritySchemes.every((scheme) => scheme.promptGrantsAuthority === false),
    ).toBe(true);
    expect(
      ouroboros.lifecycles
        .find((lifecycle) => lifecycle.id === "proposal-execution")
        ?.states.find((state) => state.id === "outcome-unknown"),
    ).toEqual({ id: "outcome-unknown", terminal: true });

    const serialized = stableStringify(ouroboros);
    for (const projectionKey of [
      "documentationOnly",
      "httpMethod",
      "mcpName",
      "operationId",
      "proposalOnly",
      "servers",
      "transport",
      "wrapperName",
      "x-network-endpoint",
      "tt.propose",
      "/tools/",
    ]) {
      expect(serialized).not.toContain(projectionKey);
    }
  });

  it("issues compact references only for verified definitions", () => {
    const definition = createDefaultOuroboros();
    const reference = referenceOuroboros(definition);
    expect(Object.isFrozen(reference)).toBe(true);
    expect(() => assertOuroborosReference(reference)).not.toThrow();
    expect(() => referenceOuroboros({ ...definition, version: "1.0.1" })).toThrow("tampered");
    const stale = { ...definition, id: `perspective_${definition.digest.slice(0, 24)}` };
    expect(verifyOuroborosIntegrity(stale)).toBe(false);
    expect(() => referenceOuroboros(stale)).toThrow("tampered");
  });

  it("rejects retired, incomplete or mixed wire references even with a current digest", () => {
    const current = referenceOuroboros(createDefaultOuroboros());
    const { id, digest, version } = current;
    for (const invalid of [
      null,
      { id, digest, version },
      { ...current, specification: "perspective/v0" },
      { ...current, id: `perspective_${digest.slice(0, 24)}` },
      { ...current, version: 0 },
      { ...current, version: "old" },
      { ...current, digest: digest.slice(0, 24) },
      { ...current, sourcePerspective: current },
    ]) {
      expect(() => assertOuroborosReference(invalid)).toThrow(TypeError);
    }
  });

  it("normalizes unordered declarations before calculating identity", () => {
    const canonical = createDefaultOuroboros();
    const source = sourceFromDefinition(canonical);
    const reordered = defineOuroboros({
      ...source,
      scopeKinds: [...(source.scopeKinds ?? [])].reverse(),
      resourceKinds: [...(source.resourceKinds ?? [])].reverse(),
      contextKinds: [...(source.contextKinds ?? [])].reverse().map((context) => ({
        ...context,
        classifications: [...context.classifications].reverse(),
        disclosurePolicies: [...context.disclosurePolicies].reverse(),
      })),
      authoritySchemes: [...(source.authoritySchemes ?? [])].reverse(),
      effectKinds: [...(source.effectKinds ?? [])].reverse(),
      lifecycles: [...(source.lifecycles ?? [])].reverse().map((lifecycle) => ({
        ...lifecycle,
        states: [...lifecycle.states].reverse(),
        transitions: [...lifecycle.transitions].reverse(),
      })),
      capabilities: [...source.capabilities]
        .reverse()
        .map((capability) => reverseCapability(capability)),
      requiredExtensions: [...(source.requiredExtensions ?? [])].reverse(),
    });

    expect(stableStringify(reordered)).toBe(stableStringify(canonical));
    expect(reordered.id).toBe(canonical.id);
    expect(reordered.digest).toBe(canonical.digest);
    expect(canonical.digest).toBe(sha256(stableStringify(ouroborosBody(canonical))));
    expect(canonical.id).toBe(`ouroboros_${canonical.digest.slice(0, 24)}`);
  });

  it("changes identity when any core semantic declaration changes", () => {
    const canonical = createDefaultOuroboros();
    const source = sourceFromDefinition(canonical);
    const mutations: readonly {
      /** Human-readable regression case label, independent of contract identifiers. */
      readonly name: string;
      /** Fixture transformation introducing exactly the inconsistency checked by the case. */
      readonly mutate: (input: OuroborosSource) => OuroborosSource;
    }[] = [
      {
        name: "Ouroboros version",
        mutate: (input) => ({ ...input, version: "0.3.0" }),
      },
      {
        name: "capability version",
        mutate: (input) =>
          updateCapability(input, (capability) => ({
            ...capability,
            version: "1.1.0",
          })),
      },
      {
        name: "input constraint",
        mutate: (input) =>
          updateCapability(input, (capability) => ({
            ...capability,
            inputSchema: { ...capability.inputSchema, minProperties: 2 },
          })),
      },
      {
        name: "effect kind",
        mutate: (input) =>
          updateCapability(input, (capability) => ({
            ...capability,
            effects: capability.effects.map((effect, index) =>
              index === 0 ? { ...effect, kindRef: "destructive" } : effect,
            ),
          })),
      },
      {
        name: "authority requirement",
        mutate: (input) =>
          updateCapability(input, (capability) => ({
            ...capability,
            authority: {
              kind: "scheme",
              schemeRef: "capability-lease",
              claims: { exactContextBinding: false },
            },
          })),
      },
      {
        name: "context bound",
        mutate: (input) =>
          updateCapability(input, (capability) => ({
            ...capability,
            contexts: capability.contexts.map((context) => ({
              ...context,
              maxBytes: context.maxBytes - 1,
            })),
          })),
      },
    ];

    for (const mutation of mutations) {
      const changed = defineOuroboros(mutation.mutate(source));
      expect(changed.digest, mutation.name).not.toBe(canonical.digest);
      expect(changed.id, mutation.name).not.toBe(canonical.id);
    }
  });

  it("detects post-definition tampering", () => {
    const ouroboros = createDefaultOuroboros();
    expect(verifyOuroborosIntegrity(ouroboros)).toBe(true);
    expect(verifyOuroborosIntegrity({ ...ouroboros, title: "Tampered title" })).toBe(false);
    expect(
      verifyOuroborosIntegrity({
        ...ouroboros,
        digest: "0".repeat(64),
      }),
    ).toBe(false);
    expect(
      verifyOuroborosIntegrity({
        ...ouroboros,
        capabilities: ouroboros.capabilities.map((capability) => ({
          ...capability,
          execution: {
            ...capability.execution,
            idempotency: "none",
          },
        })),
      }),
    ).toBe(false);
  });

  it("rejects open object schemas at canonical boundaries and when nested", () => {
    const ouroboros = createDefaultOuroboros();
    const source = sourceFromDefinition(ouroboros);
    const openSchemas: readonly OuroborosSource[] = [
      updateCapability(source, (capability) => ({
        ...capability,
        inputSchema: { type: "object" },
      })),
      updateCapability(source, (capability) => ({
        ...capability,
        outputSchema: {
          ...capability.outputSchema,
          properties: {
            nested: { type: "object", properties: {} },
          },
        },
      })),
      {
        ...source,
        authoritySchemes: (source.authoritySchemes ?? []).map((scheme) =>
          scheme.id === "capability-lease"
            ? { ...scheme, evidenceSchema: { type: "object" } }
            : scheme,
        ),
      },
    ];

    for (const open of openSchemas) {
      expect(() => defineOuroboros(open)).toThrow("open_object_schema");
    }
  });

  it("rejects non-finite JSON data before hashing", () => {
    const source = sourceFromDefinition(createDefaultOuroboros());
    expect(() =>
      defineOuroboros(
        updateCapability(source, (capability) => ({
          ...capability,
          inputSchema: {
            ...capability.inputSchema,
            maximum: Number.NaN,
          },
        })),
      ),
    ).toThrow("finite, acyclic JSON data");
  });

  it("allows domain fields that merely share names with projection concepts", () => {
    const source = sourceFromDefinition(createDefaultOuroboros());
    expect(() =>
      defineOuroboros(
        updateCapability(source, (capability) => ({
          ...capability,
          inputSchema: {
            type: "object",
            additionalProperties: false,
            required: ["path", "transport"],
            properties: {
              path: { type: "string" },
              transport: { type: "string" },
            },
          },
        })),
      ),
    ).not.toThrow();
  });

  it("rejects unknown semantic references", () => {
    const source = sourceFromDefinition(createDefaultOuroboros());
    const unknownReferences: readonly {
      /** Human-readable regression case label, independent of contract identifiers. */
      readonly name: string;
      /** Portable authoring fixture supplied to the conformance assertion. */
      readonly source: OuroborosSource;
      /** Expected diagnostic text for the deliberately malformed fixture. */
      readonly message: string;
    }[] = [
      {
        name: "lifecycle",
        source: updateCapability(source, (capability) => ({
          ...capability,
          lifecycleRef: "missing-lifecycle",
        })),
        message: "Unknown lifecycle",
      },
      {
        name: "resource kind",
        source: updateCapability(source, (capability) => ({
          ...capability,
          targets: capability.targets.map((target) => ({
            ...target,
            resourceKindRef: "missing-resource",
          })),
        })),
        message: "Unknown resource kind",
      },
      {
        name: "context kind",
        source: updateCapability(source, (capability) => ({
          ...capability,
          contexts: capability.contexts.map((context) => ({
            ...context,
            acceptsKindRefs: ["missing-context"],
          })),
        })),
        message: "Unknown context kind",
      },
      {
        name: "authority scheme",
        source: updateCapability(source, (capability) => ({
          ...capability,
          authority: {
            kind: "scheme",
            schemeRef: "missing-authority",
            claims: {},
          },
        })),
        message: "Unknown authority scheme",
      },
      {
        name: "effect kind",
        source: updateCapability(source, (capability) => ({
          ...capability,
          effects: capability.effects.map((effect) => ({
            ...effect,
            kindRef: "missing-effect",
          })),
        })),
        message: "Unknown effect kind",
      },
      {
        name: "effect target",
        source: updateCapability(source, (capability) => ({
          ...capability,
          effects: capability.effects.map((effect) => ({
            ...effect,
            targetRef: "missing-target",
          })),
        })),
        message: "Unknown effect target",
      },
      {
        name: "parent resource kind",
        source: {
          ...source,
          resourceKinds: (source.resourceKinds ?? []).map((resource) => ({
            ...resource,
            parentKindRefs: ["missing-parent"],
          })),
        },
        message: "Unknown parent resource kind",
      },
    ];

    for (const unknown of unknownReferences) {
      expect(() => defineOuroboros(unknown.source), unknown.name).toThrow(unknown.message);
    }
  });

  it("rejects duplicate identities and declarations", () => {
    const source = sourceFromDefinition(createDefaultOuroboros());
    const capability = source.capabilities[0];
    const lifecycle = (source.lifecycles ?? [])[0];
    if (capability === undefined || lifecycle === undefined) {
      throw new Error("Expected the reference definitions");
    }
    const firstError = capability.errors[0];
    const firstState = lifecycle.states[0];
    if (firstError === undefined || firstState === undefined) {
      throw new Error("Expected reference errors and lifecycle states");
    }

    expect(() =>
      defineOuroboros({
        ...source,
        capabilities: [capability, capability],
      }),
    ).toThrow("Duplicate capability");
    expect(() =>
      defineOuroboros({
        ...source,
        capabilities: [
          {
            ...capability,
            errors: [firstError, firstError],
          },
        ],
      }),
    ).toThrow("Duplicate error code");
    expect(() =>
      defineOuroboros({
        ...source,
        lifecycles: [
          {
            ...lifecycle,
            states: [...lifecycle.states, firstState],
          },
        ],
      }),
    ).toThrow("Duplicate lifecycle state");
  });
});
