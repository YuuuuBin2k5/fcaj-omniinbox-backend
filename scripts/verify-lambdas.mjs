import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { FUNCTIONS } from "./package-lambdas.mjs";

const ROOT = path.resolve(import.meta.dirname, "..");
const FUNCTIONS_DIR = path.join(ROOT, "functions");

const IMPORT_RE = /^\s*import\s+(?:[\s\S]*?\s+from\s+)?["']([^"']+)["']/gm;
const SECRET_PATTERNS = [
  { name: "Telegram bot token", re: /\b\d{8,10}:[A-Za-z0-9_-]{30,}\b/ },
  { name: "AWS access key", re: /\bAKIA[0-9A-Z]{16}\b/ },
  { name: "Retired Claude 3 Haiku ID", re: /anthropic\.claude-3-haiku-20240307-v1:0/i },
];

const errors = [];

for (const fn of FUNCTIONS) {
  const helpers = fn.helpers ?? [];
  for (const file of ["index.mjs", ...helpers]) {
    const sourcePath = path.join(FUNCTIONS_DIR, fn.name, file);
    const label = `[${fn.name}/${file}]`;
    if (!fs.existsSync(sourcePath)) {
      errors.push(`${label} Missing source file.`);
      continue;
    }

    const syntax = spawnSync(process.execPath, ["--check", sourcePath], { encoding: "utf8" });
    if (syntax.status !== 0) {
      errors.push(`${label} Syntax error:\n${syntax.stderr || syntax.stdout}`);
    }
    const src = fs.readFileSync(sourcePath, "utf8");
    for (const [, spec] of src.matchAll(IMPORT_RE)) {
      if (!spec.startsWith("node:") && !spec.startsWith("@aws-sdk/") &&
          !helpers.some((helper) => spec === `./${helper}`)) {
        errors.push(`${label} Import "${spec}" is not included in the Lambda package.`);
      }
    }
    for (const rule of SECRET_PATTERNS) {
      if (rule.re.test(src)) errors.push(`${label} Matched forbidden pattern (${rule.name}).`);
    }
    if (file === "index.mjs") {
      if (!/export\s+(?:const|function)\s+createHandler\b/.test(src)) {
        errors.push(`${label} Must export createHandler(deps) for unit testability.`);
      }
      if (!/export\s+const\s+handler\b/.test(src)) {
        errors.push(`${label} Must export AWS Lambda entrypoint "export const handler".`);
      }
    }
  }
}

if (errors.length > 0) {
  console.error("❌ verify-lambdas failed:\n - " + errors.join("\n - "));
  process.exit(1);
}

console.log(`✅ verify-lambdas OK — ${FUNCTIONS.length} Lambda functions verified (self-contained ESM, Node 22.x compatible).`);
