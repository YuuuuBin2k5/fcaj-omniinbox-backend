import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import zlib from "node:zlib";
import { spawnSync } from "node:child_process";
import { buildSingleFileZip, crc32, packageLambdas, FUNCTIONS } from "../scripts/package-lambdas.mjs";
import { inspectFunction, NAM_GUARDED } from "../scripts/verify-lambdas.mjs";

const ROOT = path.resolve(import.meta.dirname, "..");
const source = 'export function createHandler() { return async () => ({ statusCode: 200 }); }\nexport const handler = createHandler();\n';
const guard = 'export function createOriginGuard() { return async () => null; }\n';

function inspectZip(zip) {
  const eocd = zip.length - 22;
  assert.equal(zip.readUInt32LE(eocd), 0x06054b50);
  const count = zip.readUInt16LE(eocd + 10);
  assert.equal(zip.readUInt16LE(eocd + 8), count);
  assert.equal(zip.readUInt16LE(eocd + 20), 0);
  let cd = zip.readUInt32LE(eocd + 16);
  assert.equal(cd + zip.readUInt32LE(eocd + 12), eocd);
  const entries = new Map();
  let expectedLocalOffset = 0;
  for (let i = 0; i < count; i++) {
    assert.equal(zip.readUInt32LE(cd), 0x02014b50);
    const method = zip.readUInt16LE(cd + 10);
    const crc = zip.readUInt32LE(cd + 16);
    const compressedSize = zip.readUInt32LE(cd + 20);
    const size = zip.readUInt32LE(cd + 24);
    const nameLen = zip.readUInt16LE(cd + 28);
    const extra = zip.readUInt16LE(cd + 30);
    const comment = zip.readUInt16LE(cd + 32);
    const attr = zip.readUInt32LE(cd + 38);
    const local = zip.readUInt32LE(cd + 42);
    const name = zip.subarray(cd + 46, cd + 46 + nameLen).toString("utf8");
    assert.ok(!entries.has(name));
    assert.equal(local, expectedLocalOffset);
    assert.equal(zip.readUInt32LE(local), 0x04034b50);
    assert.equal(zip.readUInt16LE(local + 8), method);
    assert.equal(zip.readUInt32LE(local + 14), crc);
    assert.equal(zip.readUInt32LE(local + 18), compressedSize);
    assert.equal(zip.readUInt32LE(local + 22), size);
    assert.equal(zip.readUInt16LE(local + 26), nameLen);
    assert.equal(zip.subarray(local + 30, local + 30 + nameLen).toString("utf8"), name);
    const start = local + 30 + nameLen + zip.readUInt16LE(local + 28);
    const compressed = zip.subarray(start, start + compressedSize);
    assert.equal(method, name.endsWith("/") ? 0 : 8);
    const raw = method === 0 ? compressed : zlib.inflateRawSync(compressed);
    assert.equal(raw.length, size);
    assert.equal(crc32(raw), crc);
    assert.equal(attr, name.endsWith("/") ? ((0o040755 << 16) | 0x10) >>> 0 : (0o100644 << 16) >>> 0);
    entries.set(name, { raw, attr });
    expectedLocalOffset = start + compressedSize;
    cd += 46 + nameLen + extra + comment;
  }
  assert.equal(expectedLocalOffset, zip.readUInt32LE(eocd + 16));
  assert.equal(cd, eocd);
  return entries;
}

function fixture(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "omni-package-fixture-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const functionsDir = path.join(root, "functions");
  const pkg = { name: "fixture", version: "1.0.0", type: "module", devDependencies: { "@aws-sdk/client-ssm": "1.0.0" } };
  const lock = { lockfileVersion: 3, packages: { "": pkg, "node_modules/@aws-sdk/client-ssm": { version: "1.0.0" } } };
  fs.writeFileSync(path.join(root, "package.json"), JSON.stringify(pkg));
  fs.writeFileSync(path.join(root, "package-lock.json"), JSON.stringify(lock));
  const sdk = path.join(root, "node_modules", "@aws-sdk", "client-ssm");
  fs.mkdirSync(sdk, { recursive: true });
  fs.writeFileSync(path.join(sdk, "package.json"), JSON.stringify({ name: "@aws-sdk/client-ssm", version: "1.0.0", type: "module", main: "index.mjs" }));
  fs.writeFileSync(path.join(sdk, "index.mjs"), "export const fixture = true;\n");
  for (const fn of FUNCTIONS) {
    const dir = path.join(functionsDir, fn.name);
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, "index.mjs"), (fn.originGuard ? 'import { createOriginGuard } from "./origin-guard.mjs";\n' : "") + source);
    if (fn.originGuard) fs.writeFileSync(path.join(dir, "origin-guard.mjs"), guard);
  }
  return { root, functionsDir, packageRoot: root, distDir: path.join(root, "dist"), pkg, sdk };
}

function removeGuard(f, name) {
  const dir = path.join(f.functionsDir, name);
  fs.rmSync(path.join(dir, "origin-guard.mjs"));
  fs.writeFileSync(path.join(dir, "index.mjs"), source);
}

test("buildSingleFileZip preserves the root entry and POSIX 0644 permissions", () => {
  const raw = Buffer.from(source);
  const zip = buildSingleFileZip("index.mjs", raw);
  const entries = inspectZip(zip);
  assert.equal(entries.size, 1);
  assert.deepEqual(entries.get("index.mjs").raw, raw);
  assert.deepEqual(zip, buildSingleFileZip("index.mjs", raw));
});

test("packageLambdas --core-only builds five complete core ZIPs from a synchronized fixture", (t) => {
  const f = fixture(t);
  const built = packageLambdas({ ...f, coreOnly: true });
  assert.equal(built.length, 5);
  assert.ok(!fs.existsSync(path.join(f.distDir, "omni-ai-suggester.zip")));
  for (const item of built) {
    const zip = fs.readFileSync(item.zipPath);
    const entries = inspectZip(zip);
    assert.deepEqual(entries.get("index.mjs").raw, fs.readFileSync(path.join(f.functionsDir, item.name, "index.mjs")));
    assert.equal(entries.has("origin-guard.mjs"), FUNCTIONS.find((fn) => fn.name === item.name).originGuard);
    assert.ok(entries.has("node_modules/@aws-sdk/client-ssm/package.json"));
    assert.ok(entries.has("package.json") && entries.has("package-lock.json"));
  }
});

test("missing outbound guard blocks core release before any ZIP is written", (t) => {
  const f = fixture(t);
  removeGuard(f, "omni-outbound-sender");
  const fn = FUNCTIONS.find((item) => item.name === "omni-outbound-sender");
  const result = inspectFunction(fn, { functionsDir: f.functionsDir, packageConfig: f.pkg, strictGuard: false });
  assert.equal(result.errors.length, 0);
  assert.equal(result.warnings.length, 1);
  assert.throws(() => packageLambdas({ ...f, coreOnly: true }), /omni-outbound-sender.*Origin Guard source pending/);
  assert.ok(!fs.existsSync(f.distDir));
});

test("verifier keeps rejecting unapproved local imports inside the guard", (t) => {
  const f = fixture(t);
  const fn = FUNCTIONS.find((item) => item.name === "omni-api-handler");
  fs.appendFileSync(path.join(f.functionsDir, fn.name, "origin-guard.mjs"), 'import "./unexpected.mjs";\n');
  const result = inspectFunction(fn, { functionsDir: f.functionsDir, packageConfig: f.pkg });
  assert.ok(result.errors.some((message) => /Disallowed or undeclared import.*unexpected/.test(message)));
  assert.throws(() => packageLambdas({ ...f, namOnly: true }), /unexpected\.mjs/);
  assert.ok(!fs.existsSync(f.distDir));
});

test("packager rejects an installed SDK version that differs from the lockfile", (t) => {
  const f = fixture(t);
  fs.writeFileSync(path.join(f.sdk, "package.json"), JSON.stringify({ version: "2.0.0" }));
  assert.throws(() => packageLambdas({ ...f, namOnly: true }), /Installed version mismatch/);
  assert.ok(!fs.existsSync(f.distDir));
});

test("package:nam ships the actual two handlers, matching helpers and lock-pinned SDKs; imports in isolation", (t) => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "omni-nam-zip-test-"));
  t.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
  const built = packageLambdas({ namOnly: true, distDir: path.join(tmp, "dist") });
  assert.deepEqual(built.map((item) => item.name).sort(), [...NAM_GUARDED].sort());
  for (const item of built) {
    const entries = inspectZip(fs.readFileSync(item.zipPath));
    for (const name of ["index.mjs", "origin-guard.mjs"]) {
      assert.deepEqual(entries.get(name).raw, fs.readFileSync(path.join(ROOT, "functions", item.name, name)));
    }
    for (const name of ["package.json", "package-lock.json"]) {
      assert.deepEqual(entries.get(name).raw, fs.readFileSync(path.join(ROOT, name)));
    }
    const lock = JSON.parse(entries.get("package-lock.json").raw.toString("utf8"));
    for (const [key, meta] of Object.entries(lock.packages)) {
      if (!key) continue;
      assert.equal(JSON.parse(entries.get(`${key}/package.json`).raw.toString("utf8")).version, meta.version);
    }
    const unpacked = path.join(tmp, item.name);
    for (const [name, { raw }] of entries) {
      const output = path.join(unpacked, ...name.split("/"));
      if (name.endsWith("/")) fs.mkdirSync(output, { recursive: true });
      else {
        fs.mkdirSync(path.dirname(output), { recursive: true });
        fs.writeFileSync(output, raw);
      }
    }
    const result = spawnSync(process.execPath, ["--input-type=module", "-e", 'const handler = await import("./index.mjs"); const guard = await import("./origin-guard.mjs"); if (typeof handler.handler !== "function" || typeof guard.createOriginGuard !== "function") process.exit(1);'], {
      cwd: unpacked,
      env: { ...process.env, NODE_PATH: "", AWS_EC2_METADATA_DISABLED: "true" },
      encoding: "utf8",
      timeout: 30_000,
    });
    assert.equal(result.status, 0, result.stderr || result.stdout || String(result.error));
  }
});
