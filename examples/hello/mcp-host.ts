import { createToolRuntime, type ToolNameOptions } from "@juxnow/tubular";
import { createTypedMcpServer } from "@juxnow/tubular/mcp";
import { findProjects } from "./bindings.js";
import type { WorkspaceContext } from "./tools.js";

/** Public example name compatible with clients that reject dots in tool identifiers. */
export const projectToolName = "projects_find";

/** Include the configured client's server-name prefix in the portable function-name budget. */
export const projectToolNames: ToolNameOptions = Object.freeze({
  clientPrefix: "mcp_tubular-projects_",
});

/** Synthetic context selected by the local launcher, never by tool arguments. */
export const projectContext: WorkspaceContext = Object.freeze({
  projects: Object.freeze(["Tubular contracts", "Tubular examples", "Ouroboros vocabulary"]),
});

/** Create a session with host-owned read permission; deny mode exercises the same tool contract. */
export function createProjectMcpServer(allowReads: boolean) {
  const runtime = createToolRuntime({
    definitions: [findProjects({ name: projectToolName, effect: "read" })],
    authorize: ({ tool }) => (allowReads && tool.effect === "read" ? "ALLOW" : "DENY"),
  });
  return createTypedMcpServer({
    runtime,
    context: projectContext,
    name: "tubular-projects-example",
    toolNames: projectToolNames,
  });
}
