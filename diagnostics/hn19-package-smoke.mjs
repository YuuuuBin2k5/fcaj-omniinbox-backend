import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { crc32 } from '../scripts/package-lambdas.mjs';
const root=path.resolve(import.meta.dirname,'..');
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


// Keep extracts under ignored dist; each handler is imported without parent SDK resolution.
const destination=path.join(root,'dist',`hn19-package-smoke-${Date.now()}`);
for(const file of fs.readdirSync(path.join(root,'dist/core')).filter(x=>x.endsWith('.zip'))) {
  const name=file.slice(0,-4), entries=inspectZip(fs.readFileSync(path.join(root,'dist/core',file)));
  for(const [entry,{raw}] of entries) {
    assert.ok(!entry.startsWith('/') && !entry.includes('\\') && !entry.split('/').includes('..'));
    const target=path.join(destination,name,entry);
    if(entry.endsWith('/'))fs.mkdirSync(target,{recursive:true});
    else {fs.mkdirSync(path.dirname(target),{recursive:true});fs.writeFileSync(target,raw);}
  }
  assert.deepEqual(entries.get('index.mjs').raw,fs.readFileSync(path.join(root,'functions',name,'index.mjs')));
  if(entries.has('origin-guard.mjs'))assert.deepEqual(entries.get('origin-guard.mjs').raw,fs.readFileSync(path.join(root,'functions',name,'origin-guard.mjs')));
  const result=spawnSync(process.execPath,['--input-type=module','-e',
    'const m=await import("./index.mjs"); if(typeof m.handler!=="function"||typeof m.createHandler!=="function")process.exit(1);'],
    {cwd:path.join(destination,name),encoding:'utf8',env:{...process.env,NODE_PATH:'',AWS_EC2_METADATA_DISABLED:'true'},timeout:30000});
  assert.equal(result.status,0,result.stderr||result.stdout||String(result.error));
  console.log(`${name}: ZIP CRC, source bytes, dependencies and index.handler import PASS (${entries.size} entries)`);
}
