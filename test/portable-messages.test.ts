import { describe, expect, it } from "vitest";
import { isJsonValue } from "../src/core/json.js";
import { snapshotJson } from "../src/core/json-data.js";
import {
  assertJsonSafe,
  createOuroborosFailureOutcome,
  createOuroborosInvocation,
  createOuroborosSuccessOutcome,
} from "../src/ouroboros/messages.js";
import { portableMessageScenario } from "./fixtures/portable-messages.js";
import { scenarioSeeds } from "./fixtures/scenarios.js";

describe.each(scenarioSeeds)("portable message snapshots (seed %i)", (seed) => {
  it("preserves related references and detaches and freezes invocation and outcome data", () => {
    const f = portableMessageScenario(seed);
    const invocation = createOuroborosInvocation(f.invocation);
    const success = createOuroborosSuccessOutcome(f.success);
    const failure = createOuroborosFailureOutcome(f.failure);
    expect(invocation).toMatchObject(f.invocation);
    expect(success).toMatchObject(f.success);
    expect(failure).toMatchObject(f.failure);
    expect(invocation.contexts).toEqual([]);
    expect(success.traces).toEqual([]);
    expect(Object.isFrozen(invocation.input)).toBe(true);
    expect(Object.isFrozen(failure.error.details)).toBe(true);
    f.input.content = "Edited after submission";
    f.output.summary = "Edited after completion";
    expect(invocation.input).not.toEqual(f.input);
    expect(success.output).not.toEqual(f.output);
    expect(JSON.parse(JSON.stringify(success))).toEqual(success);
  });
});

describe("portable boundary validation", () => {
  it("rejects changing getters without calling them on every constructor path", () => {
    const f = portableMessageScenario(42);
    let reads = 0;
    const payload = Object.defineProperty({}, "content", {
      enumerable: true,
      /** A second read would replace validated data with a non-JSON function. */
      get() {
        reads += 1;
        return reads === 1 ? f.input.content : () => "invalid";
      },
    });
    expect(() => assertJsonSafe(payload, "Payload")).toThrow(/JSON-safe/);
    expect(isJsonValue(payload)).toBe(false);
    expect(() => createOuroborosInvocation({ ...f.invocation, input: payload })).toThrow();
    expect(() => createOuroborosSuccessOutcome({ ...f.success, output: payload })).toThrow();
    expect(() =>
      createOuroborosFailureOutcome({
        ...f.failure,
        error: { ...f.failure.error, details: payload },
      }),
    ).toThrow();
    const request = Object.defineProperty(f.success, "output", {
      /** Request-level accessors must also be rejected before reading any fields. */
      get() {
        reads += 1;
        return f.output;
      },
    });
    expect(() => createOuroborosSuccessOutcome(request)).toThrow();
    expect(reads).toBe(0);
  });

  it("retains the inspected snapshot even when a proxy changes subsequent descriptors", () => {
    const f = portableMessageScenario(7);
    let inspections = 0;
    const output = new Proxy(f.output, {
      /** Change the reported value if a caller mistakenly re-inspects the original object. */
      getOwnPropertyDescriptor(target, key) {
        const descriptor = Object.getOwnPropertyDescriptor(target, key);
        inspections += 1;
        return descriptor === undefined
          ? undefined
          : { ...descriptor, value: inspections === 1 ? f.output.summary : () => "invalid" };
      },
    });
    const result = createOuroborosSuccessOutcome({ ...f.success, output });
    expect(result.output).toEqual(f.output);
    expect(inspections).toBe(1);
    expect(JSON.parse(JSON.stringify(result.output))).toEqual(f.output);
  });

  it.each([
    ["extra array property", (): unknown => Object.assign(["record"], { extra: () => "invalid" })],
    [
      "custom iterator",
      () =>
        Object.assign(["record"], {
          [Symbol.iterator]: () => {
            throw new Error("must not run");
          },
        }),
    ],
    ["sparse array", () => new Array(2)],
    ["custom prototype", () => new Date("2026-12-13T00:00:00Z")],
    ["hidden property", () => Object.defineProperty({}, "hidden", { value: "record" })],
    ["nonfinite number", () => Infinity],
    ["undefined", (): unknown => undefined],
  ] as const)("rejects %s in portable payloads", (_name, makeValue) => {
    const f = portableMessageScenario(42);
    expect(() => createOuroborosSuccessOutcome({ ...f.success, output: makeValue() })).toThrow(
      /JSON-safe/,
    );
  });

  it("rejects indexed getters and cyclic or excessively nested payloads", () => {
    let reads = 0;
    const array = Object.defineProperty(["record"], "0", {
      enumerable: true,
      /** Indexed array access must use descriptors rather than invoke this accessor. */
      get() {
        reads += 1;
        return "record";
      },
    });
    expect(() => assertJsonSafe(array, "Array")).toThrow();
    expect(reads).toBe(0);
    const cycle: unknown[] = [];
    cycle.push(cycle);
    expect(() => assertJsonSafe(cycle, "Cycle")).toThrow(/circular/);
    let nested: unknown = "leaf";
    for (let index = 0; index < 102; index += 1) nested = [nested];
    expect(() => assertJsonSafe(nested, "Deep input")).toThrow(/depth/);
  });

  it("preserves special JSON keys and rejects throwing proxy inspection without leaking errors", () => {
    const payload: unknown = JSON.parse('{"__proto__":{"polluted":true},"constructor":"data"}');
    const f = portableMessageScenario(42);
    const output = createOuroborosSuccessOutcome({ ...f.success, output: payload }).output;
    expect(output).toEqual(payload);
    expect(Object.hasOwn(Object.prototype, "polluted")).toBe(false);
    const hostile = new Proxy(
      {},
      {
        /** Boundary diagnostics must not expose this deliberately sensitive exception text. */
        ownKeys() {
          throw new Error("private fixture token");
        },
      },
    );
    const result = snapshotJson(hostile);
    expect(result.ok).toBe(false);
    expect(JSON.stringify(result)).not.toContain("private fixture token");
  });

  it.each([
    ["correlationId", 42],
    ["correlationId", ""],
    ["principal", { id: 42, externalIdentities: [] }],
    ["principal", { id: "agent", externalIdentities: [{ namespace: "provider", subject: 42 }] }],
    ["scopes", [{ id: "scope", kind: false }]],
    ["scopes", "scope"],
    ["capability", { id: "capability", version: 1 }],
    [
      "source",
      { namespace: "provider", resourceKind: "message", resourceId: 42, parentResourceId: null },
    ],
    ["contexts", [{ kindRef: "context", id: "selected", digest: 42 }]],
    ["contexts", null],
    ["authorityEvidence", [{ schemeRef: "lease", id: 42, digest: null }]],
  ] as const)("rejects malformed invocation %s", (field, value) => {
    const f = portableMessageScenario(7);
    expect(() =>
      Reflect.apply(createOuroborosInvocation, undefined, [{ ...f.invocation, [field]: value }]),
    ).toThrow(TypeError);
  });

  it("validates success and failure metadata at the JavaScript boundary", () => {
    const f = portableMessageScenario(7);
    expect(() =>
      Reflect.apply(createOuroborosSuccessOutcome, undefined, [
        { ...f.success, correlationId: 42 },
      ]),
    ).toThrow(/Correlation/);
    expect(() =>
      Reflect.apply(createOuroborosSuccessOutcome, undefined, [
        { ...f.success, traces: [{ namespace: "provider", kind: "request", id: false }] },
      ]),
    ).toThrow(/Trace/);
    for (const error of [
      { ...f.failure.error, retryable: "false" },
      { ...f.failure.error, details: [] },
      { ...f.failure.error, code: 42 },
    ]) {
      expect(() =>
        Reflect.apply(createOuroborosFailureOutcome, undefined, [{ ...f.failure, error }]),
      ).toThrow(TypeError);
    }
  });
});
