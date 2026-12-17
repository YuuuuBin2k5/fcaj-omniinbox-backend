import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { isBuiltin } from "node:module";

const ROOT = path.resolve(import.meta.dirname, "..");
const FUNCTIONS_DIR = path.join(ROOT, "functions");

export const FUNCTIONS = [
  { name: "omni-webhook-ingest", core: true, originGuard: true, owner: "nam" },
  { name: "omni-message-normalizer", core: true, originGuard: false, owner: "nam" },
  { name: "omni-api-handler", core: true, originGuard: true, owner: "nam" },
  { name: "omni-ws-handler", core: true, originGuard: false, owner: "duy" },
  { name: "omni-outbound-sender", core: true, originGuard: true, owner: "duy" },
  { name: "omni-ai-suggester", core: false, originGuard: true, owner: "duy" },
];
export const NAM_GUARDED = FUNCTIONS.filter((fn) => fn.owner === "nam" && fn.originGuard).map((fn) => fn.name);

const SHARED_EXPORT = 'export { createOriginGuard } from "../../shared/security/origin-guard.mjs";';

const IMPORT_RE = /^\s*import\s+(?:[\s\S]*?\s+from\s+)?["']([^"']+)["']/gm;
const SECRET_PATTERNS = [
  { name: "Telegram bot token", re: /\b\d{8,10}:[A-Za-z0-9_-]{30,}\b/ },
  { name: "AWS access key", re: /\bAKIA[0-9A-Z]{16}\b/ },
  { name: "Retired Claude 3 Haiku ID", re: /anthropic\.claude-3-haiku-20240307-v1:0/i },
];
const importsOf = (src) => [...src.matchAll(IMPORT_RE)].map((match) => match[1]);

// Packaging always uses strictGuard=true. The local verifier may report the
// teammate's not-yet-synced sources as pending, never as release-ready.
export function inspectFunction(fn, {
  functionsDir = FUNCTIONS_DIR,
  packageConfig = JSON.parse(fs.readFileSync(path.join(ROOT, "package.json"), "utf8")),
  strictGuard = true,
} = {}) {
  const errors = [];
  const warnings = [];
  const sources = [];
  const sourceText = new Map();
  const declared = { ...packageConfig.dependencies, ...packageConfig.devDependencies };
  const dir = path.join(functionsDir, fn.name);
  const entry = path.join(dir, "index.mjs");
  const helper = path.join(dir, "origin-guard.mjs");
  const fail = (message) => errors.push(`[${fn.name}] ${message}`);
  if (!fs.existsSync(entry) || !fs.lstatSync(entry).isFile()) {
    fail("Missing or non-regular entrypoint: index.mjs");
    return { errors, warnings, sources };
  }
  const src = fs.readFileSync(entry, "utf8");
  const entryImports = importsOf(src);
  const hasGuardImport = entryImports.includes("./origin-guard.mjs");
  const hasHelper = fs.existsSync(helper);
  if (fn.originGuard) {
    if (!hasGuardImport || !hasHelper) {
      const message = `[${fn.name}] Origin Guard source pending: index.mjs import and origin-guard.mjs are both required.`;
      if (!strictGuard && fn.owner === "duy" && !hasGuardImport && !hasHelper) warnings.push(message);
      else errors.push(message);
    }
  } else if (hasGuardImport || hasHelper) {
    fail("HTTP Origin Guard is not applicable to this function.");
  }

  function inspectSource(filename, file, text, allowHelper) {
    if (!fs.lstatSync(file).isFile()) {
      fail(`Non-regular source file: ${filename}`);
      return;
    }
    const syntax = spawnSync(process.execPath, ["--check", file], { encoding: "utf8" });
    if (syntax.status !== 0) fail(`Syntax error in ${filename}:\n${syntax.stderr || syntax.stdout || syntax.error}`);
    for (const spec of importsOf(text)) {
      if (allowHelper && spec === "./origin-guard.mjs") continue;
      if (spec.startsWith("node:") && isBuiltin(spec)) continue;
      if (/^@aws-sdk\/[a-z0-9-]+$/.test(spec) && Object.hasOwn(declared, spec)) continue;
      fail(`Disallowed or undeclared import in ${filename}: ${spec}`);
    }
    for (const rule of SECRET_PATTERNS) {
      if (rule.re.test(text)) fail(`${filename}: matched forbidden pattern (${rule.name}).`);
    }
    sources.push(filename);
    sourceText.set(filename, text);
  }

  inspectSource("index.mjs", entry, src, fn.originGuard);
  if (hasHelper && fn.originGuard) {
    if (!fs.lstatSync(helper).isFile()) fail("origin-guard.mjs must be a regular file.");
    else {
      let implementation = helper;
      if (fn.core) {
        const adapter = fs.readFileSync(helper, "utf8");
        if (adapter.trim() !== SHARED_EXPORT) {
          fail("Expected only the shared Origin Guard re-export.");
          inspectSource("origin-guard.mjs", helper, adapter, false);
        }
        implementation = path.resolve(functionsDir, "../shared/security/origin-guard.mjs");
      }
      if (!fs.existsSync(implementation) || !fs.lstatSync(implementation).isFile()) {
        fail("Missing or non-regular Origin Guard implementation.");
        return { errors, warnings, sources };
      }
      const guardSrc = fs.readFileSync(implementation, "utf8");
      inspectSource("origin-guard.mjs", implementation, guardSrc, false);
      if (!/export\s+(?:async\s+)?(?:const|function)\s+(?:createOriginGuard|verifyOrigin)\b/.test(guardSrc)) {
        fail("Origin Guard must export createOriginGuard or verifyOrigin.");
      }
    }
  }
  if (!/export\s+(?:const|function)\s+createHandler\b/.test(src)) fail("Must export createHandler(deps) for unit testability.");
  if (!/export\s+const\s+handler\b/.test(src)) fail('Must export AWS Lambda entrypoint "export const handler".');
  return { errors, warnings, sources, sourceText };
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename)) {
  const strict = process.argv.includes("--strict");
  const results = FUNCTIONS.map((fn) => inspectFunction(fn, { strictGuard: strict || fn.owner === "nam" }));
  const errors = results.flatMap((r) => r.errors);
  const warnings = results.flatMap((r) => r.warnings);
  for (const warning of warnings) console.warn(`PENDING (not release-ready): ${warning}`);
  if (errors.length > 0) {
    console.error("verify-lambdas failed:\n - " + errors.join("\n - "));
    process.exitCode = 1;
  } else {
    console.log(`verify-lambdas OK: ${FUNCTIONS.length} entrypoints checked; ${warnings.length} pending guard source(s). Node ${process.version}.`);
  }
}
