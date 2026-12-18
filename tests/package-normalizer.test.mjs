import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { packageLambdas } from "../scripts/package-lambdas.mjs";

test("normalizer-only packages exactly one real target without requiring other guards", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "omni-normalizer-package-"));
  try {
    const results = packageLambdas({ coreOnly: false, namOnly: false, normalizerOnly: true, distDir: dir });
    assert.deepEqual(results.map((r) => r.name), ["omni-message-normalizer"]);
    assert.deepEqual(fs.readdirSync(dir), ["omni-message-normalizer.zip"]);
    const zip = path.join(dir, "omni-message-normalizer.zip");
    assert.equal(results[0].zipPath, zip);
    assert.equal(fs.statSync(zip).size, results[0].bytes);
    assert.ok(results[0].entries > 3);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("normalizer-only rejects conflicting packaging modes before writing ZIPs", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "omni-normalizer-conflict-"));
  try {
    for (const flags of [{ coreOnly: true, namOnly: false }, { coreOnly: false, namOnly: true }]) {
      assert.throws(() => packageLambdas({ ...flags, normalizerOnly: true, distDir: dir }), /cannot be combined/);
    }
    assert.deepEqual(fs.readdirSync(dir), []);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
