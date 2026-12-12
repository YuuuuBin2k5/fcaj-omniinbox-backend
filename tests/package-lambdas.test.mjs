import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import zlib from "node:zlib";
import { buildSingleFileZip, crc32, packageLambdas } from "../scripts/package-lambdas.mjs";

function readZipFile(zipBuf, offset) {
  assert.equal(zipBuf.readUInt32LE(offset), 0x04034b50, "Local header signature mismatch");
  const nameLen = zipBuf.readUInt16LE(offset + 26);
  const extraLen = zipBuf.readUInt16LE(offset + 28);
  const compSize = zipBuf.readUInt32LE(offset + 18);
  const uncompSize = zipBuf.readUInt32LE(offset + 22);
  const expectedCrc = zipBuf.readUInt32LE(offset + 14);
  const dataStart = offset + 30 + nameLen + extraLen;
  const compressed = zipBuf.subarray(dataStart, dataStart + compSize);
  const raw = zlib.inflateRawSync(compressed);
  assert.equal(raw.length, uncompSize);
  assert.equal(crc32(raw), expectedCrc);
  return raw;
}

function inspectZip(zipBuf) {
  const eocdOffset = zipBuf.length - 22;
  assert.equal(zipBuf.readUInt32LE(eocdOffset), 0x06054b50, "EOCD signature mismatch");
  let offset = zipBuf.readUInt32LE(eocdOffset + 16);
  const count = zipBuf.readUInt16LE(eocdOffset + 10);
  const entries = new Map();
  for (let i = 0; i < count; i += 1) {
    assert.equal(zipBuf.readUInt32LE(offset), 0x02014b50, "Central directory signature mismatch");
    const nameLen = zipBuf.readUInt16LE(offset + 28);
    const name = zipBuf.subarray(offset + 46, offset + 46 + nameLen).toString("utf8");
    entries.set(name, {
      externalAttr: zipBuf.readUInt32LE(offset + 38),
      fileOffset: zipBuf.readUInt32LE(offset + 42),
    });
    offset += 46 + nameLen + zipBuf.readUInt16LE(offset + 30) + zipBuf.readUInt16LE(offset + 32);
  }
  assert.equal(offset, eocdOffset);
  assert.equal(entries.size, count, "Duplicate zip entry");
  return entries;
}

test("buildSingleFileZip creates valid root index.mjs ZIP with POSIX 0644 permissions", () => {
  const source = Buffer.from('export const handler = async () => ({ statusCode: 200 });\n', "utf8");
  const zipBuf = buildSingleFileZip("index.mjs", source);
  const entries = inspectZip(zipBuf);
  assert.deepEqual([...entries.keys()], ["index.mjs"]);
  const parsed = entries.get("index.mjs");
  assert.equal(parsed.externalAttr, (0o100644 << 16) >>> 0);
  assert.deepEqual(readZipFile(zipBuf, parsed.fileOffset), source);
});

test("packageLambdas --core-only builds 5 valid core ZIPs without optional Phase 2 AI", () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "omni-zip-test-"));
  try {
    const built = packageLambdas({ coreOnly: true, distDir: tmpDir });
    assert.equal(built.length, 5);
    assert.ok(!fs.existsSync(path.join(tmpDir, "omni-ai-suggester.zip")));

    for (const item of built) {
      const zipBuf = fs.readFileSync(item.zipPath);
      const entries = inspectZip(zipBuf);
      const sourceDir = path.resolve(import.meta.dirname, `../functions/${item.name}`);
      assert.deepEqual(readZipFile(zipBuf, entries.get("index.mjs").fileOffset),
        fs.readFileSync(path.join(sourceDir, "index.mjs")));
      if (item.name === "omni-outbound-sender") {
        assert.deepEqual(readZipFile(zipBuf, entries.get("origin-guard.mjs").fileOffset),
          fs.readFileSync(path.join(sourceDir, "origin-guard.mjs")));
        assert.ok(entries.has("node_modules/@aws-sdk/client-ssm/package.json"));
      } else {
        assert.deepEqual([...entries.keys()], ["index.mjs"]);
      }
    }
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
