// audit-gate.mjs — CI/release vulnerability gate.
//
// Runs `npm audit --json --audit-level=high` in each given directory (default:
// repo root and client/) and fails (exit 1) on ANY advisory that is not in the
// explicit, expiring exception list below. This is not continue-on-error: the
// exceptions are named, justified, and expire on a date; after that date the
// gate fails until the underlying dependency moves.
//
// Usage: node scripts/audit-gate.mjs [dir ...]
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join } from 'node:path';

// Known exceptions, each justified and expiring on EXPIRY. After that date the
// gate fails until the underlying dependency moves.
const EXPIRY = '2027-06-01';
const EXCEPTIONS = [
  {
    id: 'GHSA-ghv9-86vm-4v8m', // cross-spawn command injection (Windows only)
    package: 'cross-spawn',
    why: 'client ESLint stays on 9 because eslint-plugin-react 7.x does not support ESLint 10; cross-spawn 8 is ESM-only and would break eslint 9. Windows-only, dev-only.',
  },
  {
    id: 'GHSA-m6qr-m48x-3xhh', package: 'cross-spawn',
    why: 'same cross-spawn exception as GHSA-ghv9-86vm-4v8m',
  },
  {
    id: 'GHSA-w3gc-668g-rf8f', package: 'cross-spawn',
    why: 'same cross-spawn exception as GHSA-ghv9-86vm-4v8m',
  },
];

const dirs = process.argv.slice(2);
const targets = dirs.length ? dirs : ['.', 'client'];
let failed = false;

for (const dir of targets) {
  const pkgPath = join(dir, 'package.json');
  if (!existsSync(pkgPath)) {
    console.error(`audit-gate: no package.json in ${dir}`);
    failed = true;
    continue;
  }
  const res = spawnSync('npm', ['audit', '--json', '--audit-level=high'], {
    cwd: dir,
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
  });
  let report;
  try {
    report = JSON.parse(res.stdout);
  } catch {
    console.error(`audit-gate: could not parse npm audit output in ${dir}:\n${res.stdout}\n${res.stderr}`);
    failed = true;
    continue;
  }
  const vulns = report.vulnerabilities || {};
  // --audit-level=high only sets npm's exit code; in JSON mode every advisory is
  // listed, so filter to critical/high ourselves.
  const names = Object.values(vulns)
    .filter((v) => v.severity === 'critical' || v.severity === 'high')
    .map((v) => v.name || Object.keys(vulns).find((k) => vulns[k] === v));
  if (names.length === 0) {
    console.log(`audit-gate: ${dir}: 0 advisories at critical/high (full tree)`);
    continue;
  }
  const now = new Date();
  const expiry = new Date(EXPIRY + 'T00:00:00Z');
  for (const name of names) {
    const v = vulns[name];
    const ids = (v.via || [])
      .filter((x) => typeof x === 'object')
      .map((x) => String(x.url || '').match(/GHSA-[a-z0-9-]+/i)?.[0])
      .filter(Boolean);
    const exc = EXCEPTIONS.find((e) => e.package === name && ids.includes(e.id));
    if (exc) {
      if (now > expiry) {
        console.error(`audit-gate: ${dir}: exception for ${name} (${ids.join(', ')}) EXPIRED on ${EXPIRY}: ${exc.why}`);
        failed = true;
      } else {
        console.log(`audit-gate: ${dir}: allowed exception ${name} ${ids.join(', ')} (expires ${EXPIRY})`);
      }
      continue;
    }
    console.error(`audit-gate: ${dir}: BLOCKED ${v.severity} ${name} (${ids.join(', ') || 'no GHSA'}) dev=${v.isDev} prod=${v.isProd}`);
    failed = true;
  }
}

if (failed) {
  console.error('audit-gate: FAIL');
  process.exit(1);
}
console.log('audit-gate: PASS');
