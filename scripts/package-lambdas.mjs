import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { FUNCTIONS, NAM_GUARDED, inspectFunction } from "./verify-lambdas.mjs";

export { FUNCTIONS };
const ROOT = path.resolve(import.meta.dirname, "..");
const FUNCTIONS_DIR = path.join(ROOT, "functions");
const CORE_ONLY = process.argv.includes("--core-only");
const NAM_ONLY = process.argv.includes("--nam-only");
const NORMALIZER_ONLY = process.argv.includes("--normalizer-only");
const MAX_UNZIPPED = 250 * 1024 * 1024;
const MAX_DIRECT_ZIP = 50 * 1024 * 1024;

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i += 1) {
    let c = i;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[i] = c >>> 0;
  }
  return table;
})();

export function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i += 1) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function validateEntryName(name) {
  if (typeof name !== "string" || !name || name.includes("\\") || name.includes(":") || name.includes("\0") ||
      name.startsWith("/") || name.replace(/\/$/, "").split("/").some((part) => !part || part === "." || part === "..")) {
    throw new Error(`Unsafe ZIP entry: ${name}`);
  }
}

// Classic ZIP, fixed DOS timestamp, UTF-8 names and explicit POSIX modes.
// Retains the original single-file format as a special case.
export function buildZip(entries) {
  if (!entries.length || entries.length > 65534) throw new Error("Unsupported ZIP entry count.");
  const localParts = [];
  const centralParts = [];
  const names = new Set();
  let offset = 0;
  let total = 0;
  for (const { name, content, directory = false } of entries) {
    validateEntryName(name);
    if (names.has(name) || name.endsWith("/") !== directory || !Buffer.isBuffer(content) || (directory && content.length)) {
      throw new Error(`Invalid or duplicate ZIP entry: ${name}`);
    }
    names.add(name);
    total += content.length;
    if (total > MAX_UNZIPPED) throw new Error("Lambda unzipped size limit exceeded.");
    const nameBuf = Buffer.from(name, "utf8");
    if (nameBuf.length > 65535) throw new Error("ZIP entry name too long.");
    const method = directory ? 0 : 8;
    const compressed = directory ? content : zlib.deflateRawSync(content);
    const crc = crc32(content);
    const local = Buffer.alloc(30 + nameBuf.length);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0x0800, 6);
    local.writeUInt16LE(method, 8);
    local.writeUInt16LE(0x5c21, 12);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(compressed.length, 18);
    local.writeUInt32LE(content.length, 22);
    local.writeUInt16LE(nameBuf.length, 26);
    nameBuf.copy(local, 30);
    const central = Buffer.alloc(46 + nameBuf.length);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE((3 << 8) | 20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(0x0800, 8);
    central.writeUInt16LE(method, 10);
    central.writeUInt16LE(0x5c21, 14);
    central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(compressed.length, 20);
    central.writeUInt32LE(content.length, 24);
    central.writeUInt16LE(nameBuf.length, 28);
    const attr = directory ? ((0o040755 << 16) | 0x10) >>> 0 : (0o100644 << 16) >>> 0;
    central.writeUInt32LE(attr, 38);
    central.writeUInt32LE(offset, 42);
    nameBuf.copy(central, 46);
    localParts.push(local, compressed);
    centralParts.push(central);
    offset += local.length + compressed.length;
  }
  const cdSize = centralParts.reduce((n, part) => n + part.length, 0);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(entries.length, 8);
  end.writeUInt16LE(entries.length, 10);
  end.writeUInt32LE(cdSize, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...localParts, ...centralParts, end]);
}

export function buildSingleFileZip(entryName, rawContent) {
  return buildZip([{ name: entryName, content: rawContent }]);
}

// Preserve deterministic UTF-16 code unit ordering independent of the host locale.
function compareNames(a, b) {
  if (a === b) return 0;
  return a < b ? -1 : 1;
}

// The current root lock contains only the shared JS SDK dependency set.
// Include the complete lock-pinned tree (rather than pruning per function)
// so the included root package.json and package-lock.json remain consistent.
// Run npm ci --include=dev first. Fail closed on missing/non-portable packages.
function lockedDependencies(packageRoot, packageConfig) {
  const lock = JSON.parse(fs.readFileSync(path.join(packageRoot, "package-lock.json"), "utf8"));
  if (lock.lockfileVersion < 2 || !lock.packages || !lock.packages[""]) throw new Error("Expected npm lockfile v2/v3 with packages map.");
  const direct = { ...packageConfig.dependencies, ...packageConfig.devDependencies };
  for (const [name, range] of Object.entries(direct)) {
    const rootDecl = { ...lock.packages[""].dependencies, ...lock.packages[""].devDependencies };
    if (rootDecl[name] !== range || !lock.packages[`node_modules/${name}`]) throw new Error(`Lockfile mismatch: ${name}. Run npm ci --include=dev.`);
  }
  const files = [];
  const seen = new Set();
  const addFile = (name, file) => {
    validateEntryName(name);
    if (seen.has(name)) throw new Error(`Duplicate package file: ${name}`);
    seen.add(name);
    files.push({ name, content: fs.readFileSync(file) });
  };
  function walk(dir, prefix) {
    for (const item of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => compareNames(a.name, b.name))) {
      // Nested dependency roots are visited separately from the lock map.
      if (item.name === "node_modules" && item.isDirectory()) continue;
      if (item.name === ".git" || item.name === ".npmrc" || /^\.env(?:\.|$)/i.test(item.name)) throw new Error(`Unexpected sensitive path in dependency: ${prefix}/${item.name}`);
      const full = path.join(dir, item.name);
      const name = `${prefix}/${item.name}`;
      if (item.isDirectory()) walk(full, name);
      else if (item.isFile()) {
        if (/\.(?:node|dll|exe|so|dylib)$/i.test(item.name)) throw new Error(`Native/platform-specific dependency requires Linux arm64 build: ${name}`);
        addFile(name, full);
      } else throw new Error(`Unsupported dependency entry: ${name}`);
    }
  }
  for (const key of Object.keys(lock.packages).filter(Boolean).sort(compareNames)) {
    validateEntryName(key);
    const meta = lock.packages[key];
    if (!key.startsWith("node_modules/") || meta.link || !meta.version) throw new Error(`Unsupported locked package: ${key}`);
    const dir = path.join(packageRoot, ...key.split("/"));
    if (!fs.existsSync(dir) || !fs.lstatSync(dir).isDirectory()) throw new Error(`Missing/non-regular locked package: ${key}. Run npm ci --include=dev.`);
    const installed = JSON.parse(fs.readFileSync(path.join(dir, "package.json"), "utf8"));
    if (installed.version !== meta.version) throw new Error(`Installed version mismatch: ${key}. Run npm ci --include=dev.`);
    walk(dir, key);
  }
  return files;
}

function withDirectories(files) {
  const dirs = new Set();
  for (const { name } of files) {
    let dir = path.posix.dirname(name);
    while (dir !== ".") {
      dirs.add(`${dir}/`);
      dir = path.posix.dirname(dir);
    }
  }
  return [...[...dirs].sort(compareNames).map((name) => ({ name, content: Buffer.alloc(0), directory: true })),
    ...files.sort((a, b) => compareNames(a.name, b.name))];
}

// Normalize first-party files from Windows checkouts to Git's LF representation.
function canonicalText(text) {
  return text.replaceAll("\r\n", "\n");
}

// Duy's outbound ZIP ships without standalone line comments. Only apply this
// profile to simple, single-line lexical forms. Reject ambiguous input.
function sourceBytes(fn, name, text) {
  const src = canonicalText(text);
  if (fn.name !== "omni-outbound-sender" || name !== "origin-guard.mjs") return Buffer.from(src);
  if (src.includes("`") || src.includes("/*") || src.includes("\\\n") || /[\r\u2028\u2029]/u.test(src)) {
    throw new Error("Outbound guard requires review before stripping comments from multiline syntax.");
  }
  return Buffer.from(src.split("\n").filter(line => !line.trimStart().startsWith("//")).join("\n"));
}

export function packageLambdas({
  coreOnly = CORE_ONLY,
  namOnly = NAM_ONLY,
  normalizerOnly = NORMALIZER_ONLY,
  distDir = path.join(ROOT, "dist", normalizerOnly ? "normalizer" : namOnly ? "nam" : coreOnly ? "core" : "all"),
  functionsDir = FUNCTIONS_DIR,
  packageRoot = ROOT,
} = {}) {
  if (coreOnly && namOnly) throw new Error("Choose either --core-only or --nam-only.");
  if (normalizerOnly && (coreOnly || namOnly)) throw new Error("--normalizer-only cannot be combined with --core-only or --nam-only.");
  const targets = FUNCTIONS.filter((fn) => normalizerOnly ? fn.name === "omni-message-normalizer" : namOnly ? NAM_GUARDED.includes(fn.name) : !coreOnly || fn.core);
  if (normalizerOnly && targets.length !== 1) throw new Error("Expected exactly one normalizer packaging target.");
  const packageConfig = JSON.parse(fs.readFileSync(path.join(packageRoot, "package.json"), "utf8"));
  const validated = targets.map((fn) => ({ fn, ...inspectFunction(fn, { functionsDir, packageConfig, strictGuard: true }) }));
  const errors = validated.flatMap((r) => r.errors);
  if (errors.length) throw new Error("Packaging blocked:\n - " + errors.join("\n - "));
  const common = ["package.json", "package-lock.json"].map((name) => ({ name, content: Buffer.from(canonicalText(fs.readFileSync(path.join(packageRoot, name), "utf8"))) }));
  common.push(...lockedDependencies(packageRoot, packageConfig));
  // Complete all preflight/build work before writing any target ZIPs.
  const built = validated.map(({ fn, sources, sourceText }) => {
    const files = [...common, ...sources.map((name) => ({ name, content: sourceBytes(fn, name, sourceText.get(name)) }))];
    const entries = withDirectories(files);
    const zipBuf = buildZip(entries);
    if (zipBuf.length > MAX_DIRECT_ZIP) throw new Error(`${fn.name}: ZIP exceeds 50 MiB direct-upload limit.`);
    return { name: fn.name, core: fn.core, zipPath: path.join(distDir, `${fn.name}.zip`), bytes: zipBuf.length, entries: entries.length, zipBuf };
  });
  fs.mkdirSync(distDir, { recursive: true });
  return built.map(({ zipBuf, ...item }) => {
    fs.writeFileSync(item.zipPath, zipBuf);
    return item;
  });
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename)) {
  try {
    for (const item of packageLambdas()) {
      console.log(`[${item.core ? "CORE" : "OPTIONAL PHASE 2"}] ${path.relative(ROOT, item.zipPath)} (${item.bytes} bytes, ${item.entries} entries)`);
    }
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
