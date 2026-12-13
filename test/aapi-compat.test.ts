import { describe, expect, it } from "vitest";
import {
  type AapiV0ContextItem,
  type AapiV0Invocation,
  type AapiV0Result,
  type AapiV0SourceReference,
  aapiV0ContextItemToOuroboros,
  aapiV0InvocationToOuroboros,
  aapiV0PrincipalToOuroboros,
  aapiV0ResultToOuroboros,
  aapiV0ScopeToOuroboros,
  aapiV0SourceToOuroboros,
  ouroborosContextItemToAapiV0,
  ouroborosInvocationToAapiV0,
  ouroborosOutcomeToAapiV0,
  ouroborosPrincipalToAapiV0,
  ouroborosScopeToAapiV0,
  ouroborosSourceToAapiV0,
} from "../src/ouroboros/aapi-v0.js";
import { compatibilityScenario, scenarioSeeds } from "./fixtures/scenarios.js";

describe.each(scenarioSeeds)("AAPI v0 clean-room compatibility (seed %i)", (seed) => {
  const { ouroboros, principal, scope, source, contextItem } = compatibilityScenario(seed);
  it("rejects an Ouroboros reference whose id does not bind its digest", () => {
    expect(() =>
      aapiV0InvocationToOuroboros(
        {
          correlationId: "correlation-invalid-ouroboros",
          principal,
          scope,
          capability: "activity.summarize",
          input: {},
          source,
        },
        { ...ouroboros, id: "ouroboros_0123456789abcdef01234567" },
        "1.0.0",
      ),
    ).toThrow("must match its digest");
  });

  it("round-trips every implemented supporting shape", () => {
    expect(ouroborosPrincipalToAapiV0(aapiV0PrincipalToOuroboros(principal))).toEqual(principal);
    expect(ouroborosScopeToAapiV0(aapiV0ScopeToOuroboros(scope))).toEqual(scope);
    expect(ouroborosSourceToAapiV0(aapiV0SourceToOuroboros(source))).toEqual(source);
    expect(ouroborosContextItemToAapiV0(aapiV0ContextItemToOuroboros(contextItem))).toEqual(
      contextItem,
    );
  });

  it("preserves omission of an optional parent resource id", () => {
    const parentless: AapiV0SourceReference = {
      provider: "discord",
      resourceType: "channel",
      resourceId: "direct-message-channel",
    };

    const roundTrip = ouroborosSourceToAapiV0(aapiV0SourceToOuroboros(parentless));
    expect(roundTrip).toEqual(parentless);
    expect("parentResourceId" in roundTrip).toBe(false);
  });

  it("rejects a legacy payload getter before translating its references", () => {
    let reads = 0;
    const invocation = Object.defineProperty(
      { correlationId: "getter", principal, scope, capability: "activity.summarize", source },
      "input",
      {
        enumerable: true,
        /** Adversarial boundary accessor must not execute during legacy translation. */
        get() {
          reads += 1;
          return {};
        },
      },
    );
    expect(() =>
      Reflect.apply(aapiV0InvocationToOuroboros, undefined, [invocation, ouroboros, "1.0.0"]),
    ).toThrow(/JSON-safe/);
    expect(reads).toBe(0);
  });

  it("round-trips an invocation with nested JSON input", () => {
    const invocation: AapiV0Invocation<{
      /** Fixture audience retained as capability input during legacy-to-portable translation. */
      readonly audience: string;
      /** Nonempty task objective retained verbatim as context, never interpreted as an authority grant. */
      readonly objective: string;
      /** Fixture context records whose attribution and provenance must survive translation. */
      readonly items: readonly AapiV0ContextItem[];
    }> = {
      correlationId: "correlation-1",
      principal,
      scope,
      capability: "activity.summarize",
      input: {
        audience: "MJ",
        objective: "Catch up.",
        items: [contextItem],
      },
      source,
    };

    const encoded = aapiV0InvocationToOuroboros(invocation, ouroboros, "1.0.0");
    expect(encoded.protocol).toBe("ouroboros.invocation/v0");
    expect(encoded.ouroboros).toEqual(ouroboros);
    expect(encoded.capability).toEqual({
      id: "activity.summarize",
      version: "1.0.0",
    });
    expect(ouroborosInvocationToAapiV0(encoded)).toEqual(invocation);
    expect(encoded).not.toHaveProperty("perspective");
    const stale = { ...ouroboros, id: `perspective_${ouroboros.digest.slice(0, 24)}` };
    expect(() => ouroborosInvocationToAapiV0({ ...encoded, ouroboros: stale })).toThrow(
      "must match its digest",
    );
  });

  it("represents providerRequestId only as an opaque trace", () => {
    const result: AapiV0Result<{
      /** Fixture success summary expected to survive round-trip translation. */
      readonly headline: string;
      /** Fixture decision strings retained in successful portable output. */
      readonly decisions: readonly string[];
    }> = {
      correlationId: "correlation-1",
      capability: "activity.summarize",
      output: { headline: "Caught up", decisions: [] },
      providerRequestId: "req_test",
    };

    const encoded = aapiV0ResultToOuroboros(result, ouroboros, "1.0.0");
    expect(encoded.protocol).toBe("ouroboros.outcome/v0");
    expect(encoded.ouroboros).toEqual(ouroboros);
    expect("providerRequestId" in encoded).toBe(false);
    expect(encoded.traces).toEqual([
      {
        namespace: "aapi-v0",
        kind: "provider-request",
        id: "req_test",
      },
    ]);
    expect(ouroborosOutcomeToAapiV0(encoded)).toEqual(result);
    expect(encoded).not.toHaveProperty("perspective");
    const stale = { ...ouroboros, id: `perspective_${ouroboros.digest.slice(0, 24)}` };
    expect(() => ouroborosOutcomeToAapiV0({ ...encoded, ouroboros: stale })).toThrow(
      "must match its digest",
    );
  });

  it("round-trips a result that has no provider request trace", () => {
    const result: AapiV0Result<readonly string[]> = {
      correlationId: "correlation-2",
      capability: "system.status",
      output: ["awake"],
    };

    const roundTrip = ouroborosOutcomeToAapiV0(aapiV0ResultToOuroboros(result, ouroboros, "1.0.0"));
    expect(roundTrip).toEqual(result);
    expect("providerRequestId" in roundTrip).toBe(false);
  });

  it("rejects non-JSON invocation input", () => {
    const invocation: AapiV0Invocation<unknown> = {
      correlationId: "correlation-3",
      principal,
      scope,
      capability: "activity.summarize",
      input: { callback: (): void => undefined },
      source,
    };

    expect(() => aapiV0InvocationToOuroboros(invocation, ouroboros, "1.0.0")).toThrow(
      /AAPI invocation must be JSON-safe/u,
    );
  });

  it("rejects non-JSON and circular result output", () => {
    const invalidResult: AapiV0Result<unknown> = {
      correlationId: "correlation-4",
      capability: "activity.summarize",
      output: Number.POSITIVE_INFINITY,
    };
    const circular: {
      /** Deliberately cyclic fixture link used to prove JSON boundary rejection. */
      self?: unknown;
    } = {};
    circular.self = circular;
    const circularResult: AapiV0Result<unknown> = {
      correlationId: "correlation-5",
      capability: "activity.summarize",
      output: circular,
    };

    expect(() => aapiV0ResultToOuroboros(invalidResult, ouroboros, "1.0.0")).toThrow(
      /finite numbers/u,
    );
    expect(() => aapiV0ResultToOuroboros(circularResult, ouroboros, "1.0.0")).toThrow(
      /circular reference/u,
    );
  });
});
