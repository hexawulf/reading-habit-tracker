// Contract test for .github/workflows/release.yml and the release jobs in
// ci.yml (A3). The release workflow is the only thing allowed to publish
// GitHub releases, so its security-relevant shape is pinned here with plain
// string/regex checks (no YAML library): trigger, least-privilege checkout,
// write scopes only on the publish job, SHA-pinned actions, the gate running
// BEFORE publishing, the assets (tarball + CycloneDX SBOMs + SHA256SUMS), the
// no-.env assertion, attestation, --verify-tag, the "Reading Habit Tracker
// X.Y.Z" title style (non-empty), CHANGELOG notes, no conflict markers in
// CHANGELOG.md, and ci.yml dry-running the same asset steps on every PR.
const { readFileSync, existsSync } = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const releasePath = path.join(root, '.github', 'workflows', 'release.yml');
const ciPath = path.join(root, '.github', 'workflows', 'ci.yml');
const release = existsSync(releasePath) ? readFileSync(releasePath, 'utf8') : '';
const ci = readFileSync(ciPath, 'utf8');
const changelog = readFileSync(path.join(root, 'CHANGELOG.md'), 'utf8');

describe('release workflow contract', () => {
  test('release.yml exists and triggers only on v* tags', () => {
    expect(release.length).toBeGreaterThan(0);
    expect(release).toMatch(/on:\s*\n\s*push:\s*\n\s*tags:\s*\["v\*"\]/);
  });

  test('workflow-level permissions are read-only; write scopes only at job level', () => {
    expect(release).toMatch(/^permissions:\s*\n\s*contents: read\s*$/m);
    const job = release.split('  release:')[1] || '';
    expect(job).toMatch(/permissions:\s*\n\s*contents: write\s*\n\s*id-token: write\s*\n\s*attestations: write/);
  });

  test('every action is SHA-pinned and checkout does not persist credentials', () => {
    const uses = [...release.matchAll(/uses: (\S+)/g)].map((m) => m[1]);
    expect(uses.length).toBeGreaterThan(0);
    for (const ref of uses) {
      expect(ref).toMatch(/@[0-9a-f]{40}/); // action must be SHA-pinned
    }
    expect(release).toContain('persist-credentials: false');
  });

  test('the full gate runs BEFORE anything is published', () => {
    const publishAt = release.indexOf('gh release create "$RELEASE_TAG"');
    expect(publishAt).toBeGreaterThan(0);
    for (const step of [
      'node scripts/audit-gate.mjs . client',
      'npm run lint',
      'npm run typecheck',
      'npm test',
      'npm run build',
      'npm run test:e2e',
    ]) {
      expect(release).toContain(step);
      expect(release.indexOf(step)).toBeLessThan(publishAt);
    }
    // The audit gate must not be a production-only (omit=dev) audit.
    expect(release).not.toMatch(/npm audit[^\n]*--omit=dev/);
  });

  test('tag must equal package.json version in root AND client', () => {
    expect(release).toMatch(/version="\$\{RELEASE_TAG#v\}"/);
    expect(release).toContain('require("./package.json").version');
    expect(release).toContain('require("./client/package.json").version');
  });

  test('assets: tarball of server sources + client/build, CycloneDX SBOMs (root + client), SHA256SUMS verified', () => {
    expect(release).toContain('tar -czf "release/reading-habit-tracker-${RELEASE_TAG}.tar.gz"');
    expect(release).toContain('client/build');
    expect((release.match(/--sbom-format=cyclonedx/g) || []).length).toBe(2);
    expect(release).toContain('-sbom-root.cdx.json');
    expect(release).toContain('-sbom-client.cdx.json');
    expect(release).toContain('sha256sum -c SHA256SUMS');
  });

  test('the tarball assertions fail on .env, source maps, node_modules and tests', () => {
    expect(release).toMatch(/tar -tzf[\s\S]*grep -E '\(\^\|\/\)\\\.env'/);
    expect(release).toMatch(/tar -tzf[\s\S]*grep -E '\\\.map\$'/);
    expect(release).toMatch(/grep -E 'node_modules\|\(\^\|\/\)tests\?\//);
  });

  test('assets are attested with SHA-pinned actions/attest-build-provenance', () => {
    expect(release).toMatch(/actions\/attest-build-provenance@[0-9a-f]{40} # v4\.2\.2/);
    expect(release).toContain('subject-path: release/reading-habit-tracker-*');
  });

  test('publishes with --verify-tag, the "Reading Habit Tracker X.Y.Z" title style (non-empty), CHANGELOG notes', () => {
    expect(release).toContain('gh release create "$RELEASE_TAG"');
    expect(release).toContain('--verify-tag');
    // Title style pinned AND the version part must be non-empty.
    expect(release).toMatch(/--title "Reading Habit Tracker \$\{version\}"/);
    expect(release).not.toMatch(/--title "Reading Habit Tracker "\s*$/m);
    expect(release).toContain('--notes-file release-notes.md');
    expect(release).toMatch(/awk[\s\S]*heading="## \[\$version\]"[\s\S]*CHANGELOG\.md/);
  });

  test('the client build in the release gate needs no Firebase env (runtime /config.json)', () => {
    const buildIdx = release.indexOf('npm run build');
    const buildBlock = release.slice(buildIdx, release.indexOf('npm run test:e2e'));
    expect(buildBlock).not.toMatch(/REACT_APP_FIREBASE|FIREBASE_WEB/);
  });

  test('ci.yml dry-runs the same asset steps and runs the lean-install smoke on every PR', () => {
    expect(ci).toContain('release-dry-run:');
    expect(ci).toContain('prod-install-smoke:');
    expect(ci).toContain('tar -czf "release/reading-habit-tracker-${RELEASE_TAG}.tar.gz"');
    expect(ci).toContain('sha256sum -c SHA256SUMS');
    expect(ci).toContain('node scripts/prod-install-smoke.mjs');
    const smoke = readFileSync(path.join(root, 'scripts', 'prod-install-smoke.mjs'), 'utf8');
    expect(smoke).toContain('npm ci --omit=dev --ignore-scripts');
  });

  test('CHANGELOG.md has no merge-conflict markers', () => {
    expect(changelog).not.toMatch(/^<{7}|^={7}$|^>{7}/m);
  });
});
