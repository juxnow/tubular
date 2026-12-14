/** Host-selected naming constraints for external function identifiers, independent of capability authority. */
export interface ToolNameOptions {
  /** Maximum total length including the declared client prefix, from 1 through 64 ASCII characters; defaults to 64. */
  readonly maxLength?: number;
  /**
   * Client-added prefix used only for validation and the length budget, not emitted by Tubular.
   * For example, Antigravity adds mcp_<configured-server-name>_ before the tool name.
   * Omit when no client prefix is known. Must contain only ASCII letters, digits, underscores, or hyphens.
   */
  readonly clientPrefix?: string;
  /** Exact canonical-name overrides. Values must already be portable identifiers; unknown keys fail. */
  readonly aliases?: Readonly<Record<string, string>>;
}

/** Immutable association between one canonical capability name and its external function identifier. */
export interface ToolNameBinding {
  /** Exact runtime or projection source name; authorization continues to use this identity. */
  readonly canonicalName: string;
  /** External identifier containing only ASCII letters, digits, and underscores, beginning with a letter. */
  readonly name: string;
}

/** Convert separators and unsupported characters to underscores without changing ASCII letter case. */
function portableName(name: string): string {
  if (/^[A-Za-z][A-Za-z0-9_]*$/u.test(name)) return name;
  const normalized = name.replace(/[^A-Za-z0-9_]+/gu, "_").replace(/^_+|_+$/gu, "");
  if (normalized.length === 0) {
    throw new TypeError(`Tool name ${JSON.stringify(name)} needs an explicit portable alias`);
  }
  return /^[A-Za-z]/u.test(normalized) ? normalized : `tool_${normalized}`;
}

/**
 * Bind names before publishing any tools. Preserve valid names, normalize unsupported
 * characters, and reject duplicates, collisions, invalid aliases, or overlong names.
 * Names are never truncated or silently suffixed. A host can resolve an ambiguity with
 * explicit aliases. The optional client prefix counts toward the same length budget.
 */
export function createToolNameBindings(
  names: readonly string[],
  options: ToolNameOptions = {},
): readonly ToolNameBinding[] {
  const maxLength = options.maxLength ?? 64;
  if (!Number.isInteger(maxLength) || maxLength < 1 || maxLength > 64) {
    throw new TypeError("Tool name maxLength must be an integer from 1 through 64");
  }
  const prefix = options.clientPrefix ?? "";
  if (typeof prefix !== "string" || !/^[A-Za-z0-9_-]*$/u.test(prefix)) {
    throw new TypeError(
      "Client tool-name prefix must use ASCII letters, digits, underscores, or hyphens",
    );
  }
  if (prefix.length >= maxLength)
    throw new TypeError("Client prefix leaves no room for a tool name");
  const aliases = options.aliases ?? {};
  const canonicalNames = new Set<string>();
  const exposedNames = new Map<string, string>();
  const bindings = names.map((canonicalName): ToolNameBinding => {
    if (typeof canonicalName !== "string" || canonicalName.length === 0) {
      throw new TypeError("A tool requires a non-empty canonical name");
    }
    // Reject malformed Unicode rather than produce different names across encoders.
    try {
      encodeURIComponent(canonicalName);
    } catch {
      throw new TypeError("Tool name must contain valid Unicode");
    }
    if (canonicalNames.has(canonicalName)) {
      throw new TypeError(`Duplicate canonical tool name: ${canonicalName}`);
    }
    canonicalNames.add(canonicalName);
    const name = Object.hasOwn(aliases, canonicalName)
      ? aliases[canonicalName]
      : portableName(canonicalName);
    if (typeof name !== "string" || !/^[A-Za-z][A-Za-z0-9_]*$/u.test(name)) {
      throw new TypeError(
        `Tool alias for ${JSON.stringify(canonicalName)} must be a portable identifier`,
      );
    }
    if (prefix.length + name.length > maxLength) {
      throw new TypeError(
        `Tool name ${JSON.stringify(canonicalName)} exceeds the ${maxLength}-character budget including its client prefix; supply a shorter alias`,
      );
    }
    const prior = exposedNames.get(name);
    if (prior !== undefined) {
      throw new TypeError(
        `Tool name collision: ${JSON.stringify(prior)} and ${JSON.stringify(canonicalName)} both expose ${JSON.stringify(name)}; supply distinct aliases`,
      );
    }
    exposedNames.set(name, canonicalName);
    return Object.freeze({ canonicalName, name });
  });
  for (const key of Object.keys(aliases)) {
    if (!canonicalNames.has(key)) throw new TypeError(`Alias refers to an unknown tool: ${key}`);
  }
  return Object.freeze(bindings);
}
