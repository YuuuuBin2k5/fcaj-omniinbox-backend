import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';

// Local acceptance only: no AWS CLI, deployment, Telegram or live data access.
const root = path.resolve(import.meta.dirname, '..');
if (process.argv.length > 2) throw new Error('No output path arguments allowed');
if (Number(process.versions.node.split('.')[0]) !== 22) throw new Error('Use Node 22.x');
const dist = path.join(root, 'dist');
fs.mkdirSync(dist, { recursive: true });
if (!fs.lstatSync(dist).isDirectory()) throw new Error('Expected a real dist directory');
const out = fs.mkdtempSync(path.join(dist, 'hn19-acceptance-'));
console.log('Local acceptance directory:', out);
const git = (...args) => {
  const options = { cwd: root, encoding: 'utf8' };
  const r = process.platform === 'win32'
    ? spawnSync('C:\\Program Files\\Git\\cmd\\git.exe', args, options)
    : spawnSync('/usr/bin/git', args, options);
  if (r.status !== 0) throw new Error(r.stderr || String(r.error));
  return r.stdout.trim();
};
const revision = git('rev-parse', 'HEAD');
const dirty = git('status', '--porcelain=v1');
const results = [];
function run(name, args) {
  const started = new Date().toISOString();
  const r = spawnSync(process.execPath, args, { cwd: root, encoding: 'utf8', maxBuffer: 32 * 1024 * 1024,
    env: { ...process.env, AWS_EC2_METADATA_DISABLED: 'true', NODE_PATH: '' } });
  const output = `${r.stdout || ''}${r.stderr || ''}`;
  const result = { name, revision, sourceDirty: Boolean(dirty), node: process.version, nodePath: process.execPath,
    cwd: root, command: [process.execPath, ...args], startedUtc: started, endedUtc: new Date().toISOString(),
    exitCode: r.status, spawnError: String(r.error || ''),
    summary: output.split(/\r?\n/).filter(x => /^# (tests|pass|fail|cancelled|skipped|todo) /.test(x)) };
  fs.writeFileSync(path.join(out, name + '.txt'), JSON.stringify(result, null, 2) + '\n\n' + output);
  results.push(result);
  console.log(`${name}: exit ${r.status} ${result.summary.join('; ')}`);
  return output;
}
const nam = run('37c-05-hn19-regression-results', ['--test', 'tests/hn19-nam-concurrency.test.mjs',
  'tests/normalizer-atomic-recovery.test.mjs', 'tests/message-normalizer.test.mjs',
  'tests/api-handler.test.mjs', 'tests/nam-origin-guard.test.mjs', 'tests/webhook-ingest.test.mjs']);
const unit = run('37c-05-full-unit', ['--test', ...fs.readdirSync(path.join(root, 'tests')).filter(x => x.endsWith('.test.mjs')).sort().map(x => 'tests/' + x)]);
const cross = run('37c-06-cross-writer-final', ['--test', 'diagnostics/hn19-reproduction.test.mjs']);
fs.writeFileSync(path.join(out, '37c-06-cross-writer-final-acceptance.json'), JSON.stringify({ ...results.at(-1),
  cases: [...cross.matchAll(/^(ok|not ok) \d+ - (.+)$/gm)].map(m => ({ name: m[2], passed: m[1] === 'ok' })) }, null, 2));
run('37c-07-verifier', ['scripts/verify-lambdas.mjs']);
run('37c-07-full-core-packaging', ['scripts/package-lambdas.mjs', '--core-only']);
run('37c-07-core-package-smoke', ['diagnostics/hn19-package-smoke.mjs']);
const hash = b => crypto.createHash('sha256').update(b);
const packages = fs.existsSync(path.join(root, 'dist/core')) ? fs.readdirSync(path.join(root, 'dist/core')).filter(x => x.endsWith('.zip')).map(file => {
  const filePath = path.join(root, 'dist/core', file), raw = fs.readFileSync(filePath);
  return { functionName: file.slice(0, -4), path: filePath, bytes: raw.length, sha256Hex: hash(raw).digest('hex'), sha256Base64: hash(raw).digest('base64'),
    sourceCommit: revision, sourceDirty: Boolean(dirty), runtime: 'nodejs22.x', handler: 'index.handler' };
}) : [];
fs.writeFileSync(path.join(out, '37c-08-deployment-manifest.json'), JSON.stringify({ createdUtc: new Date().toISOString(),
  sourceCommit: revision, sourceDirty: Boolean(dirty), awsDeployment: 'NOT DEPLOYED', artifacts: packages,
  frontendSourceReviewed: 'b78bcf0093ec99c0cc5ad37f6a129c0936d81925',
  deploymentBaseline: 'UNKNOWN: deployed AWS code revision was not supplied or queried',
  candidatesAgainstNamBaseline: ['omni-outbound-sender'],
  coordinatedCandidatesAgainstPreHN19Source: ['omni-api-handler', 'omni-message-normalizer', 'omni-webhook-ingest', 'omni-outbound-sender'],
  unchangedCore: ['omni-ws-handler'],
  permissionChangesRequiredByTransaction: false,
  permissionReference: 'https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/transaction-apis-iam.html',
  prerequisites: ['Confirm actual deployed baseline and candidate code hashes', 'Existing origin parameter/SSM access must already be configured; do not modify during code upload',
    'Run coordinated frontend/backend AWS E2E after deployment approval', 'Retain SENDING/UNKNOWN quarantine and manual reconciliation; never auto resend'],
}, null, 2));
const passed = results.every(r => r.exitCode === 0) && /# pass 60\b/.test(nam) && /# pass 5\b/.test(cross) && packages.length === 5;
fs.writeFileSync(path.join(out, 'acceptance.json'), JSON.stringify({ revision, sourceDirty: Boolean(dirty), cleanAfter: !git('status', '--porcelain=v1'),
  node: process.version, passed, results, packages: packages.length,
  unitCases: [...unit.matchAll(/^ok \d+ - (.+)$/gm)].map(m=>m[1]),
  namCases: [...nam.matchAll(/^ok \d+ - (.+)$/gm)].map(m=>m[1]),
  awsDeployment: 'NOT DEPLOYED', e2eTested: false }, null, 2));
if (!passed) process.exitCode = 1;
