// Prints what a saved run wrote: node evals/show.mjs [file] [case] [arm]
import fs from "node:fs";
import path from "node:path";

const folder = path.join(import.meta.dirname, "results");
const [file = fs.readdirSync(folder).filter((name) => name.endsWith(".json")).sort().at(-1), name, arm] = process.argv.slice(2);
const { results } = JSON.parse(fs.readFileSync(path.join(folder, file), "utf8"));
for (const result of results) {
  if ((name && result.case !== name) || (arm && result.arm !== arm)) continue;
  const failed = Object.entries(result.checks).filter(([, ok]) => !ok).map(([check]) => check);
  console.log(`\n######## ${result.case} ${result.arm} #${result.run}: ${result.passed}/${result.of}${failed.length ? `  ✗ ${failed.join("; ")}` : ""}`);
  for (const note of result.written) console.log(`---- ${note.path}\n${note.markdown}`);
}
