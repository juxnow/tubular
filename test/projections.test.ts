import { describe, expect, it } from "vitest";
import { createDefaultOuroboros } from "../src/catalog.js";
import {
  createMcpToolBindings,
  projectContractCatalog,
  projectMcpTools,
  projectOpenApi,
} from "../src/contracts/projections.js";
import { stableStringify } from "../src/core/json.js";
import { compileLookingGlass } from "../src/looking-glass/compiler.js";
import { defineOuroboros, ouroborosBody } from "../src/ouroboros/definition.js";

describe("Looking Glass projections", () => {
  it("applies host aliases and prefix budgets while preserving source identity", () => {
    const ouroboros = createDefaultOuroboros();
    const options = {
      clientPrefix: "mcp_tubular_",
      maxLength: 32,
      aliases: {
        "tt.propose.workspace.note.append": "propose_note",
        "tt.proposal.status": "proposal_status",
      },
    };
    const bindings = createMcpToolBindings(ouroboros, options);
    expect(
      bindings.map((binding) => [binding.descriptor.name, binding.canonicalCapabilityId]),
    ).toEqual([
      ["propose_note", "workspace.note.append"],
      ["proposal_status", null],
    ]);
    expect(() => createMcpToolBindings(ouroboros, { maxLength: 10 })).toThrow(/budget/);
    const compilation = compileLookingGlass(ouroboros, {
      mcpNames: options,
      operationNames: { aliases: { "workspace.note.append": "append_note" } },
    });
    expect(compilation.mcpTools).toEqual(projectMcpTools(ouroboros, options));
    expect(compilation.openApi).toMatchObject({
      paths: { "/tools/workspace/note/append": { post: { operationId: "append_note" } } },
    });
    expect(compilation.sourceOuroboros.digest).toBe(ouroboros.digest);
    expect(compilation.digest).not.toBe(compileLookingGlass(ouroboros).digest);
  });

  it("rejects capability naming collisions in both native projections", () => {
    const source = ouroborosBody(createDefaultOuroboros());
    const capability = source.capabilities[0];
    if (!capability) throw new Error("Expected default capability");
    const ouroboros = defineOuroboros({
      ...source,
      capabilities: [capability, { ...capability, id: "workspace-note-append" }],
    });
    expect(() => projectMcpTools(ouroboros)).toThrow(/collision/);
    expect(() => projectOpenApi(ouroboros)).toThrow(/collision/);
    expect(
      createMcpToolBindings(ouroboros, {
        aliases: { "tt.propose.workspace-note-append": "propose_other_note" },
      }).map((binding) => binding.descriptor.name),
    ).toContain("propose_other_note");
  });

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
    expect(serialized).toContain("tt_propose_workspace_note_append");
    expect(serialized).toContain("tt_proposal_status");
    expect(serialized).toContain('"proposalOnly":true');
    expect(serialized).not.toContain('"name":"workspace.note.append"');
    expect(serialized).not.toContain("tt_approve");
    expect(serialized).not.toContain("tt_execute");
    expect(stableStringify(ouroboros)).toBe(before);
    expect(before).not.toContain("tt_propose");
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
