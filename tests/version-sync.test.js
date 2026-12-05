// A10: the four version spots stay in sync — root and client package.json
// (+ their lockfiles), the newest released CHANGELOG heading, the About
// dialog and the README version history. release.yml separately checks the
// tag against both package.json files.
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');
const json = (p) => JSON.parse(read(p));

const version = json('package.json').version;

describe('version sync (A10)', () => {
  test('root and client package.json and lockfiles carry one version', () => {
    expect(version).toMatch(/^\d+\.\d+\.\d+$/);
    for (const dir of ['', 'client/']) {
      expect(json(`${dir}package.json`).version).toBe(version);
      const lock = json(`${dir}package-lock.json`);
      expect(lock.version).toBe(version);
      expect(lock.packages[''].version).toBe(version);
    }
  });

  test('the newest released CHANGELOG heading is that version, in the form release.yml parses', () => {
    const released = read('CHANGELOG.md').match(/^## \[(\d+\.\d+\.\d+)\] - \d{4}-\d{2}-\d{2}$/m);
    expect(released && released[1]).toBe(version);
  });

  test('the About dialog shows that version and links to its release notes', () => {
    const about = read('client/src/components/AboutModal.jsx');
    expect(about).toContain(`export const APP_VERSION = '${version}';`);
    expect(about).toContain('https://github.com/hexawulf/reading-habit-tracker/releases/tag/v${APP_VERSION}');
    expect(about).toMatch(/What&apos;s new in \{APP_VERSION\}|What's new in \{APP_VERSION\}/);
  });

  test('the README version history starts with that version', () => {
    const history = read('README.md').split('## 📜 Version History')[1];
    const firstRow = history.split('\n').find((l) => /^\| \*\*\d/.test(l));
    expect(firstRow).toContain(`| **${version}** |`);
  });
});
