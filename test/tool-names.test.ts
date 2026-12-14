import { describe, expect, it } from "vitest";
import { createToolNameBindings } from "../src/contracts/tool-names.js";

describe("portable external tool names", () => {
  it.each([
    ["findProjects", "findProjects"],
    ["projects_find", "projects_find"],
    ["read__v2_", "read__v2_"],
    ["projects.find", "projects_find"],
    ["projects-find", "projects_find"],
    ["projects / find", "projects_find"],
    ["123.find", "tool_123_find"],
    ["_lookup", "lookup"],
    ["résumé.search", "r_sum_search"],
  ])("binds %s to %s without losing its canonical identity", (canonicalName, name) => {
    const bindings = createToolNameBindings([canonicalName]);
    expect(bindings).toEqual([{ canonicalName, name }]);
    expect(Object.isFrozen(bindings)).toBe(true);
    expect(Object.isFrozen(bindings[0])).toBe(true);
  });

  it("fails closed on normalization and explicit alias collisions regardless of order", () => {
    for (const names of [
      ["projects.find", "projects_find"],
      ["projects_find", "projects.find"],
    ]) {
      expect(() => createToolNameBindings(names)).toThrow(/collision/);
    }
    expect(() =>
      createToolNameBindings(["a", "b"], { aliases: { a: "lookup", b: "lookup" } }),
    ).toThrow(/collision/);
    expect(() => createToolNameBindings(["a", "a"])).toThrow(/Duplicate/);
    expect(
      createToolNameBindings(["projects.find", "projects_find"], {
        aliases: { "projects.find": "search_projects" },
      }),
    ).toEqual([
      { canonicalName: "projects.find", name: "search_projects" },
      { canonicalName: "projects_find", name: "projects_find" },
    ]);
  });

  it("requires explicit aliases for names without ASCII identifier content", () => {
    for (const name of ["..", "项目", "💡"]) {
      expect(() => createToolNameBindings([name])).toThrow(/explicit portable alias/);
      expect(createToolNameBindings([name], { aliases: { [name]: "lookup" } })[0]?.name).toBe(
        "lookup",
      );
    }
    expect(() => createToolNameBindings([""])).toThrow(/non-empty/);
    expect(() => createToolNameBindings(["\ud800"])).toThrow(/valid Unicode/);
  });

  it("bounds identifiers including client prefixes without truncating or merging long names", () => {
    const prefix = "mcp_tubular-projects_";
    const atLimit = "x".repeat(64 - prefix.length);
    expect(createToolNameBindings([atLimit], { clientPrefix: prefix })[0]?.name).toBe(atLimit);
    expect(() => createToolNameBindings([`${atLimit}x`], { clientPrefix: prefix })).toThrow(
      /budget/,
    );
    expect(createToolNameBindings(["x".repeat(64)])[0]?.name).toHaveLength(64);
    expect(() => createToolNameBindings(["x".repeat(65)])).toThrow(/budget/);
    expect(
      createToolNameBindings(["x".repeat(65)], {
        clientPrefix: prefix,
        maxLength: 40,
        aliases: { ["x".repeat(65)]: "lookup" },
      })[0]?.name,
    ).toBe("lookup");
  });

  it("rejects invalid host naming options and never reads inherited alias keys", () => {
    for (const maxLength of [0, -1, 65, 3.5, NaN]) {
      expect(() => createToolNameBindings(["lookup"], { maxLength })).toThrow(/maxLength/);
    }
    expect(() => createToolNameBindings(["a"], { clientPrefix: "x".repeat(64) })).toThrow(
      /no room/,
    );
    expect(() => createToolNameBindings(["a"], { clientPrefix: "client.name." })).toThrow(/prefix/);
    expect(() => createToolNameBindings(["a"], { aliases: { typo: "lookup" } })).toThrow(
      /unknown tool/,
    );
    for (const alias of ["", "a.b", "a-b", "9name", "💡"]) {
      expect(() => createToolNameBindings(["a"], { aliases: { a: alias } })).toThrow(
        /portable identifier/,
      );
    }
    expect(createToolNameBindings(["constructor", "toString"])).toEqual([
      { canonicalName: "constructor", name: "constructor" },
      { canonicalName: "toString", name: "toString" },
    ]);
    const aliases: Record<string, string> = {};
    Object.defineProperty(aliases, "__proto__", { value: "lookup", enumerable: true });
    expect(createToolNameBindings(["__proto__"], { aliases })[0]?.name).toBe("lookup");
  });
});
