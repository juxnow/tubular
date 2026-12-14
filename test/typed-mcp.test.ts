import { Client, InMemoryTransport } from "@modelcontextprotocol/client";
import { beforeAll, describe, expect, it } from "vitest";
import packageMetadata from "../package.json" with { type: "json" };
import {
  createTypedMcpServer,
  createTypedMcpToolBindings,
  projectTypedMcpTools,
} from "../src/typed-mcp/index.js";
import { createToolRuntime, defineTool } from "../src/typed-tools/index.js";
import { compileToolSchemas, type ToolSchemas } from "../src/typegen/index.js";

import {
  generatedGreet,
  type McpHostContext as HostContext,
  type McpInput as Input,
  type McpOutput as Output,
} from "./fixtures/greeting-tools.js";

let schema: ToolSchemas;
beforeAll(() => {
  const compiled = compileToolSchemas({
    tsconfigPath: "test/fixtures/tsconfig.json",
    entryFile: "greeting-tools.ts",
    functionNames: ["generatedGreet"],
  })["generatedGreet"];
  if (!compiled) throw new Error("Missing MCP greeting fixture schema");
  schema = compiled;
});

describe("typed MCP adapter", () => {
  it.each([false, true])(
    "routes portable names to exact canonical authorization (alias %s)",
    async (useAlias) => {
      const authorized: string[] = [];
      let deny = false;
      const runtime = createToolRuntime<HostContext>({
        definitions: [
          defineTool({
            name: "projects.find",
            description: "Fixture greeting",
            effect: "read",
            handler: generatedGreet,
          }),
        ],
        schemas: { "projects.find": schema },
        authorize: ({ tool, context }) => {
          authorized.push(tool.name);
          return deny ? "DENY" : context.decision;
        },
      });
      const toolNames = {
        clientPrefix: "mcp_tubular-projects_",
        aliases: useAlias ? { "projects.find": "lookup" } : {},
      };
      const externalName = useAlias ? "lookup" : "projects_find";
      const bindings = createTypedMcpToolBindings(runtime, toolNames);
      expect(bindings[0]).toMatchObject({
        canonicalName: "projects.find",
        descriptor: { name: externalName },
      });
      const context: HostContext = { principal: "trusted", decision: "ALLOW" };
      const server = createTypedMcpServer({ runtime, context, toolNames });
      const client = new Client({ name: "naming-test", version: "1" });
      const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
      await server.connect(serverTransport);
      await client.connect(clientTransport);
      try {
        const listed = (await client.listTools()).tools;
        expect(listed.map((tool) => tool.name)).toEqual([externalName]);
        expect(listed[0]?.inputSchema).toEqual(
          projectTypedMcpTools(runtime, toolNames)[0]?.inputSchema,
        );
        const result = await client.callTool({ name: externalName, arguments: { text: "hello" } });
        expect(result.structuredContent).toEqual({ greeting: "hello, trusted" });
        expect(authorized).toEqual(["projects.find"]);
        deny = true;
        expect(
          (await client.callTool({ name: externalName, arguments: { text: "hello" } })).isError,
        ).toBe(true);
        expect(authorized).toEqual(["projects.find", "projects.find"]);
        await expect(
          client.callTool({ name: "projects.find", arguments: { text: "hello" } }),
        ).rejects.toThrow();
        expect(authorized).toHaveLength(2);
      } finally {
        await client.close();
        await server.close();
      }
    },
  );

  it("rejects ambiguous normalized names before exposing a server", () => {
    const runtime = createToolRuntime<HostContext>({
      definitions: ["projects.find", "projects_find"].map((name) =>
        defineTool({
          name,
          description: "Fixture greeting",
          effect: "read",
          handler: generatedGreet,
        }),
      ),
      schemas: { "projects.find": schema, projects_find: schema },
      authorize: () => "DENY",
    });
    expect(() => projectTypedMcpTools(runtime)).toThrow(/collision/);
    expect(() =>
      createTypedMcpServer({ runtime, context: { principal: "host", decision: "DENY" } }),
    ).toThrow(/collision/);
  });
  it("preserves object-only output unions in MCP discovery and validation", async () => {
    const variant = (kind: string, field: string) => ({
      type: "object",
      properties: { kind: { const: kind }, [field]: { type: "string" } },
      required: ["kind", field],
      additionalProperties: false,
    });
    const output = { anyOf: [variant("found", "value"), variant("missing", "reason")] };
    const runtime = createToolRuntime({
      definitions: [
        defineTool({
          name: "lookup",
          description: "Look up a value",
          effect: "read",
          handler: (_input: Input, _context: HostContext) => ({ kind: "found", value: "yes" }),
        }),
      ],
      schemas: { lookup: { inputSchema: schema.inputSchema, outputSchema: output } },
      authorize: () => "ALLOW",
    });
    const server = createTypedMcpServer({
      runtime,
      context: { principal: "host", decision: "ALLOW" },
    });
    const client = new Client({ name: "union-test", version: "1" });
    const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
    await server.connect(serverTransport);
    await client.connect(clientTransport);
    try {
      expect((await client.listTools()).tools[0]?.outputSchema).toEqual({
        type: "object",
        ...output,
      });
      const response = await client.callTool({ name: "lookup", arguments: { text: "x" } });
      expect(response.structuredContent).toEqual({ kind: "found", value: "yes" });
      expect(response.isError).not.toBe(true);
    } finally {
      await client.close();
      await server.close();
    }
  });
  it("runs a generated TypeScript contract through the MCP client and server", async () => {
    const schemas = { generatedGreet: schema };
    const runtime = createToolRuntime<HostContext>({
      definitions: [
        defineTool<Input, Output, HostContext>({
          name: "generatedGreet",
          description: "Greet from a generated contract",
          effect: "read",
          handler: generatedGreet,
        }),
      ],
      schemas,
      authorize: ({ context }) => context.decision,
    });
    const server = createTypedMcpServer({
      runtime,
      context: { principal: "trusted", decision: "ALLOW" },
    });
    const client = new Client({ name: "typed-mcp-test", version: "0.1.0" });
    const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
    await server.connect(serverTransport);
    await client.connect(clientTransport);
    try {
      expect(client.getServerVersion()?.version).toBe(packageMetadata.version);
      const listing = await client.listTools();
      expect(listing.tools[0]).toMatchObject({
        inputSchema: schemas["generatedGreet"]?.inputSchema,
        outputSchema: schemas["generatedGreet"]?.outputSchema,
      });
      const response = await client.callTool({
        name: "generatedGreet",
        arguments: { text: "hello" },
      });
      expect(response.structuredContent).toEqual({ greeting: "hello, trusted" });
    } finally {
      await client.close();
      await server.close();
    }
  });

  it("advertises the real schemas and runs calls with host authority", async () => {
    let called = 0;
    const principals: string[] = [];
    const runtime = createToolRuntime<HostContext>({
      definitions: [
        defineTool<Input, Output, HostContext>({
          name: "greet",
          description: "Greet someone",
          effect: "read",
          /** Trusted host implementation called only after runtime input validation and authorization. */
          handler(input, context) {
            called += 1;
            principals.push(context.principal);
            return { greeting: `${input.text}, ${context.principal}` };
          },
        }),
      ],
      schemas: { greet: schema },
      authorize: ({ context }) => context.decision,
    });
    const host: HostContext = { principal: "trusted-host", decision: "ALLOW" };
    const server = createTypedMcpServer({ runtime, context: host });
    const client = new Client({ name: "typed-mcp-test", version: "0.1.0" });
    const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
    await server.connect(serverTransport);
    await client.connect(clientTransport);
    try {
      const listing = await client.listTools();
      expect(listing.tools).toHaveLength(1);
      expect(listing.tools[0]).toMatchObject({
        name: "greet",
        inputSchema: schema.inputSchema,
        outputSchema: schema.outputSchema,
      });
      const response = await client.callTool({ name: "greet", arguments: { text: "hello" } });
      expect(response.isError).not.toBe(true);
      expect(response.structuredContent).toEqual({ greeting: "hello, trusted-host" });
      expect(called).toBe(1);
      expect(principals).toEqual(["trusted-host"]);
      const forgedContext = await client.callTool({
        name: "greet",
        arguments: { text: "hello", principal: "attacker" },
      });
      expect(forgedContext.isError).toBe(true);
      expect(called).toBe(1);
    } finally {
      await client.close();
      await server.close();
    }
  });

  it.each(["ASK", "DENY"] as const)("does not execute a %s decision", async (decision) => {
    let called = 0;
    const runtime = createToolRuntime<HostContext>({
      definitions: [
        defineTool<Input, Output, HostContext>({
          name: "greet",
          description: "Greet someone",
          effect: "read",
          /** Trusted host implementation called only after runtime input validation and authorization. */
          handler() {
            called += 1;
            return { greeting: "hello" };
          },
        }),
      ],
      schemas: { greet: schema },
      authorize: ({ context }) => context.decision,
    });
    const server = createTypedMcpServer({ runtime, context: { principal: "trusted", decision } });
    const client = new Client({ name: "typed-mcp-test", version: "0.1.0" });
    const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
    await server.connect(serverTransport);
    await client.connect(clientTransport);
    try {
      const response = await client.callTool({ name: "greet", arguments: { text: "hi" } });
      expect(response.isError).toBe(true);
      expect(JSON.stringify(response)).toContain(decision.toLowerCase());
      expect(called).toBe(0);
    } finally {
      await client.close();
      await server.close();
    }
  });

  it("returns an error instead of publishing an invalid handler result", async () => {
    const runtime = createToolRuntime<HostContext>({
      definitions: [
        defineTool<Input, unknown, HostContext>({
          name: "greet",
          description: "Greet someone",
          effect: "read",
          /** Trusted host implementation called only after runtime input validation and authorization. */
          handler() {
            return { greeting: 123, secret: "do-not-leak" };
          },
        }),
      ],
      schemas: { greet: schema },
      authorize: () => "ALLOW",
    });
    const server = createTypedMcpServer({
      runtime,
      context: { principal: "trusted", decision: "ALLOW" },
    });
    const client = new Client({ name: "typed-mcp-test", version: "0.1.0" });
    const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
    await server.connect(serverTransport);
    await client.connect(clientTransport);
    try {
      const response = await client.callTool({ name: "greet", arguments: { text: "hi" } });
      expect(response.isError).toBe(true);
      expect(JSON.stringify(response)).toContain("invalid_output");
      expect(JSON.stringify(response)).not.toContain("do-not-leak");
    } finally {
      await client.close();
      await server.close();
    }
  });

  it("rejects non-object MCP tool schema roots", () => {
    const runtime = createToolRuntime<HostContext>({
      definitions: [
        defineTool<string, Output, HostContext>({
          name: "greet",
          description: "Greet someone",
          effect: "read",
          /** Trusted host implementation called only after runtime input validation and authorization. */
          handler() {
            return { greeting: "hello" };
          },
        }),
      ],
      schemas: { greet: { inputSchema: { type: "string" }, outputSchema: schema.outputSchema } },
      authorize: () => "DENY",
    });
    expect(() =>
      createTypedMcpServer({ runtime, context: { principal: "trusted", decision: "DENY" } }),
    ).toThrow("object-shaped input schema");
  });
});
