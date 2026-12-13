import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import packageMetadata from "../package.json" with { type: "json" };
import { compileTypeSchemas } from "../src/typegen/index.js";

const schemas = compileTypeSchemas({
  tsconfigPath: "scripts/tsconfig.contracts.json",
  entryFile: "../src/contracts/tool-results.ts",
  typeNames: ["ToolInputValidationFailure"],
});
const artifacts = [
  [
    "runtime-contracts.ts",
    `// Generated from authored runtime boundary types. Do not edit.\nexport const runtimeContractSchemas = ${JSON.stringify(schemas, null, 2)} as const;\n`,
  ],
  [
    "version.ts",
    `// Generated from package.json. Do not edit.\n/** Display version for the reference application and default server metadata. */\nexport const tubularVersion = ${JSON.stringify(packageMetadata.version)} as const;\n`,
  ],
] as const;
const check = process.argv.includes("--check");
if (!check) mkdirSync("src/generated", { recursive: true });
for (const [file, content] of artifacts) {
  const output = `src/generated/${file}`;
  if (check) {
    if (readFileSync(output, "utf8") !== content)
      throw new Error(`Generated runtime artifact is out of date: ${output}`);
  } else writeFileSync(output, content);
}
