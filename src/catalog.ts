import { appendNoteContract } from "./builtin/append-note.js";
import { ContractRegistry } from "./contracts/registry.js";
import type { OuroborosDefinition } from "./ouroboros/definition.js";
import { ouroborosFromRegistry } from "./profiles/totally-tubular.js";

/** Construct the legacy catalog with the governed append-note capability registered once. */
export function createDefaultRegistry(): ContractRegistry {
  return new ContractRegistry([appendNoteContract]);
}

/** Derive the experimental portable definition from the default canonical registry. */
export function createDefaultOuroboros(): OuroborosDefinition {
  return ouroborosFromRegistry(createDefaultRegistry());
}
