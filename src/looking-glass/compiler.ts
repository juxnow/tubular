import {
  projectContractCatalog,
  projectMcpTools,
  projectOpenApi,
} from "../contracts/projections.js";
import type { ToolNameOptions } from "../contracts/tool-names.js";
import { deepFreezeJsonObject, type JsonObject, sha256, stableStringify } from "../core/json.js";
import {
  type OuroborosDefinition,
  type OuroborosReference,
  referenceOuroboros,
} from "../ouroboros/definition.js";

/** Experimental deterministic projection bundle derived from one validated portable contract. */
export interface LookingGlassCompilation extends JsonObject {
  /** Wire discriminator for this version of the envelope; it does not authenticate the sender. */
  readonly protocol: "looking-glass.compilation/v0";
  /** Exact portable contract reference from which every bundled projection was derived. */
  readonly sourceOuroboros: OuroborosReference;
  /** Deterministic provider-neutral discovery projection of the verified source contract. */
  readonly contractCatalog: JsonObject;
  /** Native proposal-only MCP discovery definitions wrapped for documentation. */
  readonly mcpTools: JsonObject;
  /** OpenAPI 3.1 documentation projection marked as having no actual HTTP endpoints. */
  readonly openApi: JsonObject;
  /** SHA-256 digest of the source reference and every bundled projection, excluding this digest field. */
  readonly digest: string;
}

/** Verify a portable definition and seal its deterministic catalog, MCP, and OpenAPI projections into one digest-bound bundle. */
export function compileLookingGlass(
  ouroboros: OuroborosDefinition,
  options: LookingGlassOptions = {},
): LookingGlassCompilation {
  const sourceOuroboros = referenceOuroboros(ouroboros);
  const contractCatalog = projectContractCatalog(ouroboros);
  const mcpTools = projectMcpTools(ouroboros, options.mcpNames);
  const openApi = projectOpenApi(ouroboros, options.operationNames);
  const body = {
    protocol: "looking-glass.compilation/v0" as const,
    sourceOuroboros,
    contractCatalog,
    mcpTools,
    openApi,
  };
  return deepFreezeJsonObject({
    ...body,
    digest: sha256(stableStringify(body)),
  });
}

/** Host-selected projection naming overrides, included through the generated artifacts in the compilation digest. */
export interface LookingGlassOptions {
  /** MCP aliases use the proposal source key tt.propose.<capability-id> or tt.proposal.status. */
  readonly mcpNames?: ToolNameOptions;
  /** OpenAPI operation aliases use exact capability IDs. */
  readonly operationNames?: ToolNameOptions;
}
