import { createToolRuntime } from "@juxnow/tubular";
import { createTypedMcpServer } from "@juxnow/tubular/mcp";
import { findProjects } from "./bindings.js";
import type { WorkspaceContext } from "./tools.js";

/** Synthetic context selected by the local launcher, never by tool arguments. */
export const projectContext: WorkspaceContext = Object.freeze({
  projects: Object.freeze(["Tubular contracts", "Tubular examples", "Ouroboros vocabulary"]),
});

/** Create a session with host-owned read permission; deny mode exercises the same tool contract. */
export function createProjectMcpServer(allowReads: boolean) {
  const runtime = createToolRuntime({
    definitions: [findProjects({ name: "projects.find", effect: "read" })],
    authorize: ({ tool }) => (allowReads && tool.effect === "read" ? "ALLOW" : "DENY"),
  });
  return createTypedMcpServer({
    runtime,
    context: projectContext,
    name: "tubular-projects-example",
  });
}
