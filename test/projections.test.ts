import { describe, expect, it } from "vitest";
import { createDefaultOuroboros } from "../src/catalog.js";
import {
  projectContractCatalog,
  projectMcpTools,
  projectOpenApi,
} from "../src/contracts/projections.js";
import { stableStringify } from "../src/core/json.js";
import { compileLookingGlass } from "../src/looking-glass/compiler.js";

describe("Looking Glass projections", () => {
  it("derives every projection from one Ouroboros", () => {
    const ouroboros = createDefaultOuroboros();
    const sourceReference = stableStringify({
      id: ouroboros.id,
      digest: ouroboros.digest,
      version: ouroboros.version,
      specification: ouroboros.specification,
    });
    const artifacts = [
      projectContractCatalog(ouroboros),
      projectMcpTools(ouroboros),
      projectOpenApi(ouroboros),
    ];
    for (const artifact of artifacts) {
      const serialized = stableStringify(artifact);
      expect(serialized).toContain("workspace.note.append");
      expect(serialized).toContain("workspace-write");
      expect(serialized).toContain("exact-human-approval");
      expect(serialized).toContain(ouroboros.digest);
      expect(serialized).toContain(sourceReference.slice(1, -1));
    }
  });

  it("marks OpenAPI-shaped paths as documentation, never endpoints", () => {
    const artifact = projectOpenApi(createDefaultOuroboros());
    expect(artifact["servers"]).toEqual([]);
    expect(artifact["x-documentation-projection"]).toBe(true);
    expect(artifact["x-network-endpoint"]).toBe(false);
    expect(stableStringify(artifact)).toContain('"x-network-endpoint":false');
  });

  it("compiles byte-deterministically from an unchanged Ouroboros", () => {
    const left = compileLookingGlass(createDefaultOuroboros());
    const right = compileLookingGlass(createDefaultOuroboros());
    expect(stableStringify(left)).toBe(stableStringify(right));
    expect(left.digest).toBe(right.digest);
  });

  it("refuses to project a tampered Ouroboros", () => {
    const ouroboros = createDefaultOuroboros();
    const tampered = { ...ouroboros, title: "Changed after sealing" };
    expect(() => projectContractCatalog(tampered)).toThrow("tampered");
    expect(() => projectMcpTools(tampered)).toThrow("tampered");
    expect(() => projectOpenApi(tampered)).toThrow("tampered");
    expect(() => compileLookingGlass(tampered)).toThrow("tampered");
  });

  it("keeps proposal wrapping outside the canonical Ouroboros", () => {
    const ouroboros = createDefaultOuroboros();
    const before = stableStringify(ouroboros);
    const artifact = projectMcpTools(ouroboros);
    const serialized = stableStringify(artifact);
    expect(serialized).toContain("tt.propose.workspace.note.append");
    expect(serialized).toContain("tt.proposal.status");
    expect(serialized).toContain('"proposalOnly":true');
    expect(serialized).not.toContain('"name":"workspace.note.append"');
    expect(serialized).not.toContain("tt.approve");
    expect(serialized).not.toContain("tt.execute");
    expect(stableStringify(ouroboros)).toBe(before);
    expect(before).not.toContain("tt.propose");
    expect(before).not.toContain("proposalOnly");
  });

  it("publishes only Ouroboros lineage metadata", () => {
    const ouroboros = createDefaultOuroboros();
    const catalog = stableStringify(projectContractCatalog(ouroboros));
    const mcp = stableStringify(projectMcpTools(ouroboros));
    const openApi = stableStringify(projectOpenApi(ouroboros));
    const compilation = compileLookingGlass(ouroboros);
    expect(compilation.contractCatalog["sourceOuroboros"]).toEqual(compilation.sourceOuroboros);
    expect(compilation.mcpTools["sourceOuroboros"]).toEqual(compilation.sourceOuroboros);
    expect(compilation.openApi["x-ouroboros-source"]).toEqual(compilation.sourceOuroboros);
    expect(stableStringify(compilation)).not.toMatch(/perspective|port-authority/i);
    const retiredProtocolStem = ["second", "surface"].join("-");
    const retiredSourceKey = ["source", "Surface"].join("");
    const retiredExtensionStem = `x-${retiredProtocolStem}`;

    expect(catalog).toContain('"sourceOuroboros"');
    expect(mcp).toContain('"x-ouroboros-capability"');
    expect(mcp).toContain('"x-ouroboros-source"');
    expect(openApi).toContain('"x-ouroboros-source"');
    for (const artifact of [catalog, mcp, openApi]) {
      expect(artifact).not.toContain(retiredProtocolStem);
      expect(artifact).not.toContain(retiredSourceKey);
      expect(artifact).not.toContain(retiredExtensionStem);
    }
  });
});
