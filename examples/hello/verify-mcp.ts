import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { createToolRuntime } from "@juxnow/tubular";
import { projectTypedMcpTools } from "@juxnow/tubular/mcp";
import { Client } from "@modelcontextprotocol/client";
import { StdioClientTransport } from "@modelcontextprotocol/client/stdio";
import { findProjects } from "./bindings.js";
import { projectContext, projectToolName, projectToolNames } from "./mcp-host.js";

const serverPath = fileURLToPath(new URL("./mcp-server.js", import.meta.url));
const timeout = 10_000;

/** Exercise discovery and real stdio calls with the local host's allow or deny policy. */
async function verifySession(allowReads: boolean): Promise<void> {
  const client = new Client({ name: "tubular-example-check", version: "1.0.0" });
  const transport = new StdioClientTransport({
    command: process.execPath,
    args: [serverPath, ...(allowReads ? [] : ["--deny"])],
    stderr: "pipe",
    maxBufferSize: 1_048_576,
  });
  const errors: Error[] = [];
  client.onerror = (error) => errors.push(error);
  let stderr = "";
  transport.stderr?.on("data", (chunk: Buffer) => {
    stderr = (stderr + chunk.toString("utf8")).slice(-4096);
  });
  try {
    await client.connect(transport, { timeout });
    const catalog = createToolRuntime({
      definitions: [findProjects({ name: projectToolName, effect: "read" })],
      authorize: () => "DENY",
    });
    const expected = projectTypedMcpTools(catalog, projectToolNames)[0];
    assert(expected);
    const { tools } = await client.listTools(undefined, { timeout });
    assert.equal(tools.length, 1);
    assert.equal(tools[0]?.name, expected.name);
    assert.match(
      `mcp_tubular-projects_${tools[0]?.name}`,
      /^[a-zA-Z0-9_-]{1,64}$/,
      "Example discovery must fit Antigravity's complete tool-name constraint",
    );
    assert.equal(tools[0]?.description, expected.description);
    assert.deepEqual(tools[0]?.inputSchema, expected.inputSchema);
    assert.deepEqual(tools[0]?.outputSchema, expected.outputSchema);
    assert.equal(tools[0]?.inputSchema.additionalProperties, false);

    const result = await client.callTool(
      { name: projectToolName, arguments: { query: "TUBULAR", limit: 1 } },
      { timeout },
    );
    if (!allowReads) {
      assert.equal(result.isError, true);
      assert.equal(result.structuredContent, undefined);
      assert.match(JSON.stringify(result.content), /Tool call failed: deny/);
      return;
    }
    assert.equal(result.isError, false);
    assert.deepEqual(result.structuredContent, { projects: [projectContext.projects[0]] });
    const concurrent = await Promise.all(
      projectContext.projects.map((query) =>
        client.callTool({ name: projectToolName, arguments: { query } }, { timeout }),
      ),
    );
    for (const [index, response] of concurrent.entries()) {
      assert.equal(response.isError, false);
      assert.deepEqual(response.structuredContent, { projects: [projectContext.projects[index]] });
    }
    for (const args of [
      { query: "" },
      { query: 42 },
      { query: "Tubular", limit: 101 },
      { query: "Tubular", projects: ["Unauthorized workspace"] },
      { query: "Tubular", allowReads: true },
    ]) {
      const rejected = await client.callTool(
        { name: projectToolName, arguments: args },
        { timeout },
      );
      assert.equal(rejected.isError, true);
      assert.equal(rejected.structuredContent, undefined);
    }
    const afterRejection = await client.callTool(
      { name: projectToolName, arguments: { query: "no matching project" } },
      { timeout },
    );
    assert.equal(afterRejection.isError, false);
    assert.deepEqual(afterRejection.structuredContent, { projects: [] });
  } finally {
    await client.close();
    await transport.close();
    assert.deepEqual(errors, [], "Unexpected protocol errors or stdout contamination");
    assert.equal(stderr, "", "Unexpected server diagnostics");
  }
}

await verifySession(true);
await verifySession(false);

// A disconnected launcher must not leave the server waiting on a closed stdin.
const eof = spawnSync(process.execPath, [serverPath], { input: "", encoding: "utf8", timeout });
assert.equal(eof.error, undefined);
assert.equal(eof.status, 0);
assert.equal(eof.stdout, "");
assert.equal(eof.stderr, "");
const invalid = spawnSync(process.execPath, [serverPath, "--allow-everything"], {
  input: "",
  encoding: "utf8",
  timeout,
});
assert.equal(invalid.error, undefined);
assert.equal(invalid.status, 1);
assert.equal(invalid.stdout, "");
assert.match(invalid.stderr, /startup failed/);
console.log(
  "Typed MCP stdio verified: discovery, calls, validation, host denial, concurrency, and shutdown.",
);
