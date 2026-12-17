import { inspectZip } from '../fixtures/inspect-zip.mjs';
import { FUNCTIONS } from '../scripts/verify-lambdas.mjs';
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
const root=path.resolve(import.meta.dirname,'..');

const canonical = (...parts) => fs.readFileSync(path.join(root, ...parts), 'utf8').replaceAll('\r\n', '\n');
const shared = canonical('shared', 'security', 'origin-guard.mjs');
const expected = new Map(FUNCTIONS.filter(fn => fn.core).map(fn => [fn.name, fn.originGuard]));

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
  assert.ok(expected.has(name), 'Unexpected core ZIP: ' + name);
  assert.equal(entries.get('index.mjs').raw.toString(), canonical('functions', name, 'index.mjs'));
  assert.equal(entries.has('origin-guard.mjs'), expected.get(name));
  if (expected.get(name)) {
    const source = name === 'omni-outbound-sender' ? shared.replace(/^[ \t]*\/\/[^\n]*\n/gm, '') : shared;
    assert.deepEqual(entries.get('origin-guard.mjs').raw, Buffer.from(source));
  }
  expected.delete(name);
  const result=spawnSync(process.execPath,['--input-type=module','-e',
    'const m=await import("./index.mjs"); if(typeof m.handler!=="function"||typeof m.createHandler!=="function")process.exit(1);'],
    {cwd:path.join(destination,name),encoding:'utf8',env:{...process.env,NODE_PATH:'',AWS_EC2_METADATA_DISABLED:'true'},timeout:30000});
  assert.equal(result.status,0,result.stderr||result.stdout||String(result.error));
  console.log(`${name}: ZIP CRC, source bytes, dependencies and index.handler import PASS (${entries.size} entries)`);
}
assert.equal(expected.size, 0, 'Missing core ZIPs: ' + [...expected.keys()].join(', '));
