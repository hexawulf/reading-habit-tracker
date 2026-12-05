// Contract test for ecosystem.config.js (the PM2 process definition).
// It must resolve to exactly the same app name, cwd, script, env and log
// paths as the production process it has always described — hygiene edits
// must not change any of them.
const path = require('path');

describe('ecosystem.config.js production contract', () => {
  const config = require('../ecosystem.config.js');
  const repoRoot = path.resolve(__dirname, '..');

  test('exports one app named mybooks running server.js from the repo root', () => {
    expect(Array.isArray(config.apps)).toBe(true);
    expect(config.apps).toHaveLength(1);
    const app = config.apps[0];
    expect(app.name).toBe('mybooks');
    expect(app.script).toBe('server.js');
    expect(app.cwd).toBe(repoRoot);
    expect(app.instances).toBe(1);
    expect(app.autorestart).toBe(true);
    expect(app.watch).toBe(false);
    expect(app.max_memory_restart).toBe('500M');
  });

  test('env is exactly NODE_ENV=production, PORT=5003, LOG_DIR=<cwd>/logs', () => {
    const { env } = config.apps[0];
    expect(env.NODE_ENV).toBe('production');
    expect(env.PORT).toBe(5003);
    expect(env.LOG_DIR).toBe(path.join(repoRoot, 'logs'));
    expect(Object.keys(env).sort()).toEqual(['LOG_DIR', 'NODE_ENV', 'PORT']);
  });

  test('log files are <cwd>/logs/mybooks-error.log and mybooks-out.log', () => {
    const app = config.apps[0];
    expect(app.error_file).toBe(path.join(repoRoot, 'logs', 'mybooks-error.log'));
    expect(app.out_file).toBe(path.join(repoRoot, 'logs', 'mybooks-out.log'));
  });
});
