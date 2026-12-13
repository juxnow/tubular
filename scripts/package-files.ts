import { chmodSync, globSync, writeFileSync } from "node:fs";
import path from "node:path";

// Preserve CLI executability even for consumers unpacking the archive directly.
chmodSync("dist/cli.js", 0o755);

// tsc leaves old outputs behind after a rename. Restrict npm to the current
// modules without deleting anything from a developer's existing build.
const outputs = globSync("**/*.ts", { cwd: "src" })
  .filter((file) => !file.endsWith(".d.ts"))
  .sort()
  .flatMap((file) => {
    const stem = file.slice(0, -3).split(path.sep).join("/");
    return [".js", ".d.ts", ".js.map", ".d.ts.map"].map((suffix) => `!/${stem}${suffix}`);
  });
writeFileSync("dist/.npmignore", ["**/*", "!*/", ...outputs, ""].join("\n"));
