import type { SchemaIssue, ValidationResult } from "../contracts/schema.js";
import type { JsonValue } from "./json.js";

const maxDepth = 100;

/** Construct one path-qualified validation diagnostic without including the rejected value. */
function issue(path: string, code: string, message: string): SchemaIssue {
  return { path, code, message };
}

/** Append an escaped JSON Pointer segment, preserving slash and tilde characters in property names. */
function pointer(path: string, key: string): string {
  return `${path}/${key.replaceAll("~", "~0").replaceAll("/", "~1")}`;
}

/** Copies input before evaluating it, rejecting values JSON cannot safely represent. */
function copyJson(
  value: unknown,
  path: string,
  ancestors: WeakSet<object>,
  depth: number,
): ValidationResult<JsonValue> {
  if (depth > maxDepth)
    return { ok: false, issues: [issue(path, "depth", "Maximum nesting depth exceeded")] };
  if (value === null || typeof value === "string" || typeof value === "boolean")
    return { ok: true, value };
  if (typeof value === "number" && Number.isFinite(value)) return { ok: true, value };
  if (typeof value !== "object" || value === null)
    return {
      ok: false,
      issues: [
        issue(
          path,
          "non_json",
          "Expected JSON with finite numbers, excluding undefined and non-JSON values",
        ),
      ],
    };
  if (ancestors.has(value))
    return { ok: false, issues: [issue(path, "cycle", "A circular reference is not supported")] };

  const array = Array.isArray(value);
  const prototype: unknown = Object.getPrototypeOf(value);
  if (
    array ? prototype !== Array.prototype : prototype !== Object.prototype && prototype !== null
  ) {
    return {
      ok: false,
      issues: [issue(path, "prototype", "Only plain JSON objects and arrays are supported")],
    };
  }
  const descriptors = Object.getOwnPropertyDescriptors(value);
  const keys = Reflect.ownKeys(descriptors);
  if (keys.some((key) => typeof key !== "string"))
    return { ok: false, issues: [issue(path, "symbol", "Symbol properties are not supported")] };
  ancestors.add(value);
  try {
    if (array) {
      const lengthDescriptor = descriptors["length"];
      const length: unknown = lengthDescriptor?.value;
      if (
        typeof length !== "number" ||
        !Number.isSafeInteger(length) ||
        length < 0 ||
        keys.length !== length + 1
      ) {
        return {
          ok: false,
          issues: [issue(path, "array_shape", "Expected a dense array without extra properties")],
        };
      }
      const output: JsonValue[] = [];
      for (let index = 0; index < length; index += 1) {
        const element = descriptors[String(index)];
        if (!element || !("value" in element) || !element.enumerable)
          return {
            ok: false,
            issues: [
              issue(
                pointer(path, String(index)),
                "array_shape",
                "Expected an enumerable data element",
              ),
            ],
          };
        const copied = copyJson(element.value, pointer(path, String(index)), ancestors, depth + 1);
        if (!copied.ok) return copied;
        output.push(copied.value);
      }
      return { ok: true, value: output };
    }
    const output: Record<string, JsonValue> = {};
    for (const key of keys) {
      if (typeof key !== "string") continue;
      const descriptor = descriptors[key];
      if (!descriptor || !("value" in descriptor) || !descriptor.enumerable) {
        return {
          ok: false,
          issues: [issue(pointer(path, key), "property", "Expected an enumerable data property")],
        };
      }
      const copied = copyJson(descriptor.value, pointer(path, key), ancestors, depth + 1);
      if (!copied.ok) return copied;
      Object.defineProperty(output, key, {
        value: copied.value,
        enumerable: true,
        writable: true,
        configurable: true,
      });
    }
    return { ok: true, value: output };
  } finally {
    ancestors.delete(value);
  }
}

/**
 * Copy finite plain JSON using own data descriptors, without invoking getters or
 * iterators. Reject cycles, custom prototypes, hidden/symbol properties, sparse
 * arrays, and nesting beyond 100 levels. Proxy inspection failures are sanitized;
 * inspecting a proxy can still execute its traps, so this is not a code sandbox.
 */
export function snapshotJson(value: unknown): ValidationResult<JsonValue> {
  try {
    return copyJson(value, "", new WeakSet(), 0);
  } catch {
    return {
      ok: false,
      issues: [issue("", "invalid_input", "Could not safely inspect the supplied data")],
    };
  }
}
