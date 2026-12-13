import { StdioServerTransport, serveStdio } from "@modelcontextprotocol/server/stdio";
import { createProjectMcpServer } from "./mcp-host.js";

/** Start one local stdio session. The optional deny flag is trusted launcher configuration. */
function start(): void {
  const args = process.argv.slice(2);
  if (args.length > 1 || (args.length === 1 && args[0] !== "--deny")) {
    throw new Error("Usage: node mcp-server.js [--deny]");
  }
  const handle = serveStdio(() => createProjectMcpServer(args.length === 0), {
    legacy: "serve",
    transport: new StdioServerTransport(process.stdin, process.stdout, {
      maxBufferSize: 1_048_576,
    }),
    onerror: () => {
      console.error("Tubular example MCP transport error");
    },
  });
  /** Close transport resources on a host signal; stdin EOF is handled by the SDK. */
  const close = (): void => {
    void handle.close().catch(() => {
      console.error("Tubular example MCP shutdown failed");
      process.exitCode = 1;
    });
  };
  process.once("SIGINT", close);
  process.once("SIGTERM", close);
}

try {
  start();
} catch {
  console.error("Tubular example MCP startup failed. Usage: node mcp-server.js [--deny]");
  process.exitCode = 1;
}
