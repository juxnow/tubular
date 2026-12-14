import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
  accessSync,
  constants,
  copyFileSync,
  globSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

const root = process.cwd();
const directory = mkdtempSync(path.join(tmpdir(), "tubular-consumer-"));
/** Execute a consumer verification command and surface nonzero exit output as a failed check. */
function run(command: string, args: string[], cwd = directory): string {
  const result = spawnSync(command, args, {
    cwd,
    encoding: "utf8",
    maxBuffer: 4 * 1024 * 1024,
    timeout: 60_000,
  });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(`${command} failed: ${result.stderr}\n${result.stdout}`);
  return result.stdout;
}
/** Link a required package into the isolated consumer fixture without changing the repository package graph. */
function linkPackage(name: string): void {
  const destination = path.join(directory, "node_modules", name);
  mkdirSync(path.dirname(destination), { recursive: true });
  symlinkSync(path.join(root, "node_modules", name), destination, "dir");
}

try {
  const packed: unknown = JSON.parse(
    run(
      "npm",
      [
        "pack",
        "--json",
        "--ignore-scripts",
        // npm publish --dry-run propagates its flag to lifecycle scripts.
        // Only this isolated, local pack needs to produce a real archive.
        "--dry-run=false",
        "--pack-destination",
        directory,
        "--cache",
        path.join(directory, "cache"),
      ],
      root,
    ),
  );
  if (!Array.isArray(packed)) throw new Error("Expected npm pack metadata");
  const entry: unknown = packed[0];
  if (
    typeof entry !== "object" ||
    entry === null ||
    !("filename" in entry) ||
    typeof entry.filename !== "string"
  )
    throw new Error("Missing package filename");
  const installed = path.join(directory, "node_modules/@juxnow/tubular");
  mkdirSync(installed, { recursive: true });
  run("tar", [
    "-xzf",
    path.join(directory, entry.filename),
    "--strip-components=1",
    "-C",
    installed,
  ]);
  // Assert the actual contents, including declarations and both kinds of source map.
  // A stale build must not leak a removed module or leave an advertised export incomplete.
  const manifest: unknown = JSON.parse(readFileSync(path.join(installed, "package.json"), "utf8"));
  assert(manifest !== null && typeof manifest === "object");
  assert(!("private" in manifest && manifest.private === true), "npm publication is blocked");
  assert("name" in manifest && manifest.name === "@juxnow/tubular");
  assert("version" in manifest && typeof manifest.version === "string");
  assert("license" in manifest && manifest.license === "MIT", "Expected the MIT license");
  assert("publishConfig" in manifest);
  assert.deepEqual(manifest.publishConfig, {
    access: "public",
    registry: "https://registry.npmjs.org/",
  });
  assert.equal(
    readFileSync(path.join(installed, "LICENSE"), "utf8"),
    readFileSync(path.join(root, "LICENSE"), "utf8"),
  );
  const expected = ["package.json", "README.md", "LICENSE"];
  for (const file of globSync("src/**/*.ts", { cwd: root })) {
    const source = file.split(path.sep).join("/");
    expected.push(source);
    if (source.endsWith(".d.ts")) continue;
    const module = source.slice("src/".length, -3);
    for (const extension of [".js", ".d.ts", ".js.map", ".d.ts.map"]) {
      expected.push(`dist/${module}${extension}`);
    }
  }
  const files = run("tar", ["-tzf", path.join(directory, entry.filename)])
    .trimEnd()
    .split(/\r?\n/)
    .map((file) => file.replace(/^package\//, ""));
  assert.deepEqual(files.sort(), expected.sort(), "Unexpected package contents");
  assert.match(
    readFileSync(path.join(installed, "dist/cli.js"), "utf8"),
    /^#!\/usr\/bin\/env node/,
  );
  // Exercise the packed artifact using the lockfile-installed dependencies.
  // This is deliberately offline and is not a clean dependency-resolution test.
  linkPackage("typescript");
  linkPackage("@modelcontextprotocol/server");
  linkPackage("@modelcontextprotocol/client");
  linkPackage("@types/node");
  writeFileSync(path.join(directory, "package.json"), JSON.stringify({ type: "module" }));
  writeFileSync(
    path.join(directory, "tsconfig.json"),
    JSON.stringify({
      compilerOptions: {
        strict: true,
        target: "ES2023",
        module: "NodeNext",
        moduleResolution: "NodeNext",
        skipLibCheck: false,
        outDir: "build",
        types: ["node"],
      },
      files: ["tools.ts"],
    }),
  );
  writeFileSync(
    path.join(directory, "tools.ts"),
    `/** @tubular */
export function echo(input: { value: string }, context: { prefix: string }): { value: string } {
  return { value: context.prefix + input.value };
}
`,
  );
  const cli = path.join(installed, "dist/cli.js");
  if (process.platform !== "win32") accessSync(cli, constants.X_OK);
  const generate = [
    cli,
    "generate",
    "--project",
    "tsconfig.json",
    "--entry",
    "tools.ts",
    "--out",
    "schemas.json",
    "--bindings",
    "bindings.ts",
  ];
  run(process.execPath, generate);
  run(process.execPath, [...generate, "--check"]);
  const source = `import assert from "node:assert/strict";
import * as tubular from "@juxnow/tubular";
import { assertOuroborosReference, compileLookingGlass, createDefaultOuroboros, createToolRuntime, type OuroborosDefinition } from "@juxnow/tubular";
import { compileToolBindings, compileToolSchemas } from "@juxnow/tubular/compiler";
import { createTypedMcpServer } from "@juxnow/tubular/mcp";
import { echo } from "./bindings.js";
const definition: OuroborosDefinition = createDefaultOuroboros();
assert.equal(definition.version, ${JSON.stringify(manifest.version)});
assert.equal(definition.specification, "ouroboros/v0");
const { sourceOuroboros, openApi } = compileLookingGlass(definition);
assertOuroborosReference(sourceOuroboros);
assert.equal(sourceOuroboros.digest, definition.digest);
assert.deepEqual(openApi["x-ouroboros-source"], sourceOuroboros);
assert.equal(openApi["x-network-endpoint"], false);
assert.equal(Object.keys(tubular).some((key) => /perspective/i.test(key)), false);
const runtime = createToolRuntime({ definitions: [echo({ description: "Echo", effect: "read" })], authorize: () => "ALLOW" });
assert.deepEqual(await runtime.invoke("echo", { value: "hello" }, { prefix: "host: " }), { status: "success", output: { value: "host: hello" } });
assert.equal((await runtime.invoke("echo", { value: 42 }, { prefix: "" })).status, "invalid_input");
assert.equal(typeof compileToolSchemas, "function");
assert.equal(typeof createTypedMcpServer, "function");
const bound = compileToolBindings({ tsconfigPath: "tsconfig.json", entryFile: "tools.ts", functionNames: ["echo"], outputFile: "bindings.ts" });
const initialDirectory = process.cwd();
try {
  process.chdir("build");
  const fromBuild = compileToolBindings({ tsconfigPath: "../tsconfig.json", entryFile: "tools.ts", functionNames: ["echo"], outputFile: "../bindings.ts" });
  assert.equal(fromBuild, bound);
} finally {
  process.chdir(initialDirectory);
}
`;
  const consumer = path.join(directory, "consumer.ts");
  writeFileSync(consumer, source);
  writeFileSync(
    path.join(directory, "tsconfig.build.json"),
    JSON.stringify({
      extends: "./tsconfig.json",
      files: ["tools.ts", "bindings.ts", "consumer.ts"],
    }),
  );
  const compiler = path.join(root, "node_modules/typescript/bin/tsc");
  run(process.execPath, [compiler, "-p", "tsconfig.build.json"]);
  run(process.execPath, ["build/consumer.js"]);
  writeFileSync(
    consumer,
    `${source}\necho({ description: "Wrong", effect: "read", handler: () => ({ value: "replacement" }) });\n`,
  );
  const wrongHandler = spawnSync(
    process.execPath,
    [compiler, "-p", "tsconfig.build.json", "--noEmit"],
    { cwd: directory, encoding: "utf8" },
  );
  if (wrongHandler.status === 0 || !wrongHandler.stdout.includes("'handler' does not exist"))
    throw new Error("Consumer could override the bound handler");
  const before = readFileSync(path.join(directory, "bindings.ts"), "utf8");
  writeFileSync(
    path.join(directory, "tools.ts"),
    readFileSync(path.join(directory, "tools.ts"), "utf8").replace(
      "context.prefix + input.value",
      "input.value + context.prefix",
    ),
  );
  const drift = spawnSync(process.execPath, [...generate, "--check"], {
    cwd: directory,
    encoding: "utf8",
  });
  if (
    drift.status === 0 ||
    !drift.stderr.includes("out of date") ||
    readFileSync(path.join(directory, "bindings.ts"), "utf8") !== before
  )
    throw new Error("Binding drift check failed");

  // Compile the authored MCP example against the unpacked package. The child server
  // must resolve public package exports, never repository source or a relative dist import.
  const mcpDirectory = path.join(directory, "mcp-example");
  mkdirSync(mcpDirectory);
  for (const file of [
    "tools.ts",
    "mcp-host.ts",
    "mcp-server.ts",
    "verify-mcp.ts",
    "tsconfig.json",
    "tsconfig.mcp.json",
  ]) {
    copyFileSync(path.join(root, "examples/hello", file), path.join(mcpDirectory, file));
  }
  const mcpGenerate = [
    cli,
    "generate",
    "--project",
    "tsconfig.json",
    "--entry",
    "tools.ts",
    "--out",
    "schemas.json",
    "--bindings",
    "bindings.ts",
  ];
  run(process.execPath, mcpGenerate, mcpDirectory);
  run(process.execPath, [...mcpGenerate, "--check"], mcpDirectory);
  run(process.execPath, [compiler, "-p", "tsconfig.mcp.json"], mcpDirectory);
  run(process.execPath, ["build/verify-mcp.js"], mcpDirectory);
  process.stdout.write(
    "Packed consumer verified: exports, Ouroboros projections, CLI generation, TypeScript binding, runtime validation, handler protection, drift detection, cwd changes, real MCP stdio.\n",
  );
} finally {
  rmSync(directory, { recursive: true, force: true });
}
