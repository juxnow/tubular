import {
  aapiV0PrincipalToOuroboros,
  aapiV0ScopeToOuroboros,
  aapiV0SourceToOuroboros,
} from "../../src/ouroboros/aapi-v0.js";
import type {
  CreateOuroborosFailureOutcomeRequest,
  CreateOuroborosInvocationRequest,
  CreateOuroborosSuccessOutcomeRequest,
} from "../../src/ouroboros/messages.js";
import { compatibilityScenario, scenarioRandom } from "./scenarios.js";

/** Build related invocation and outcome requests from the seeded provider/context scenario. */
export function portableMessageScenario(seed: number) {
  const scenario = compatibilityScenario(seed);
  const common = {
    ouroboros: scenario.ouroboros,
    correlationId: scenarioRandom(seed).uuid(),
    capability: { id: "activity.summarize", version: "1.0.0" },
  };
  const input = { content: scenario.contextItem.content };
  const output = { summary: scenario.contextItem.content };
  const invocation: CreateOuroborosInvocationRequest = {
    ...common,
    principal: aapiV0PrincipalToOuroboros(scenario.principal),
    scopes: [aapiV0ScopeToOuroboros(scenario.scope)],
    source: aapiV0SourceToOuroboros(scenario.source),
    input,
  };
  const success: CreateOuroborosSuccessOutcomeRequest = { ...common, output };
  const failure: CreateOuroborosFailureOutcomeRequest = {
    ...common,
    error: {
      code: "CONTEXT_UNAVAILABLE",
      message: "The selected context record is unavailable.",
      retryable: false,
      details: { sourceId: scenario.contextItem.id },
    },
  };
  return { invocation, success, failure, input, output };
}
