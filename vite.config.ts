import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';

const pkg = JSON.parse(
  readFileSync(new URL('./package.json', import.meta.url), 'utf-8')
) as { version: string };

function runGit(cmd: string): string {
  return execSync(cmd, { encoding: 'utf-8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
}

function computeSemanticVersion(fallbackVersion: string): string {
  try {
    const shortSha = runGit('git rev-parse --short HEAD');
    let major = 0;
    let minor = 0;
    let patch = 0;
    let range = 'HEAD';

    try {
      const latestTag = runGit(
        'git describe --tags --abbrev=0 --match "v[0-9]*.[0-9]*.[0-9]*"'
      );
      const match = /^v(\d+)\.(\d+)\.(\d+)/.exec(latestTag);
      if (match) {
        major = Number(match[1]);
        minor = Number(match[2]);
        patch = Number(match[3]);
        range = `${latestTag}..HEAD`;
      }
    } catch {
      // No semver tags yet; scan full history from 0.0.0
    }

    const rawLog = runGit(`git log ${range} --reverse --format=%s%x1f%b%x1e`);
    for (const entry of rawLog.split('\x1e')) {
      const trimmed = entry.trim();
      if (!trimmed) continue;
      const [subject = '', body = ''] = trimmed.split('\x1f');

      const isBreaking =
        /^[a-z]+(\([^)]+\))?!:/i.test(subject) ||
        /^BREAKING[ -]CHANGE:/im.test(body);
      if (isBreaking) {
        major += 1;
        minor = 0;
        patch = 0;
      } else if (/^feat(\([^)]+\))?:/i.test(subject)) {
        minor += 1;
        patch = 0;
      } else if (/^fix(\([^)]+\))?:/i.test(subject)) {
        patch += 1;
      }
    }

    return `${major}.${minor}.${patch}+${shortSha}`;
  } catch {
    return fallbackVersion;
  }
}

const appVersion = computeSemanticVersion(pkg.version);

export default defineConfig({
  base: './',
  define: {
    __APP_VERSION__: JSON.stringify(appVersion),
  },
  build: {
    outDir: 'dist',
    assetsDir: 'assets',
    sourcemap: false
  }
});
