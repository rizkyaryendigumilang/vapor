#!/usr/bin/env node
/**
 * Vapor Launcher Automated Version Bump & GitHub Release Trigger
 * Usage:
 *   node scripts/release.mjs patch
 *   node scripts/release.mjs minor
 *   node scripts/release.mjs major
 *   node scripts/release.mjs 1.5.0
 */

import fs from 'node:fs';
import { execSync } from 'node:child_process';

const arg = (process.argv[2] || 'patch').trim();
const pkgPath = 'package.json';
const cargoPath = 'src-tauri/Cargo.toml';
const tauriConfPath = 'src-tauri/tauri.conf.json';
const issPath = 'installer/vapor-setup.iss';
const storageJsPath = 'resources/js/services/storage.js';
const readmePaths = ['README.md', 'README.en.md'];

const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
const prevVersion = pkg.version;
const [maj, min, pat] = prevVersion.split('.').map(Number);

let nextVersion;
if (arg === 'patch') nextVersion = `${maj}.${min}.${pat + 1}`;
else if (arg === 'minor') nextVersion = `${maj}.${min + 1}.0`;
else if (arg === 'major') nextVersion = `${maj + 1}.0.0`;
else if (/^\d+\.\d+\.\d+$/.test(arg.replace(/^v/, ''))) nextVersion = arg.replace(/^v/, '');
else {
  console.error(`Invalid release bump argument: "${arg}". Use patch | minor | major | X.Y.Z`);
  process.exit(1);
}

const tag = `v${nextVersion}`;
console.log(`Bumping Vapor Launcher: v${pkg.version} -> ${tag}`);

// 1. package.json
pkg.version = nextVersion;
fs.writeFileSync(pkgPath, `${JSON.stringify(pkg, null, 2)}\n`, 'utf8');

// 2. src-tauri/Cargo.toml
const cargo = fs.readFileSync(cargoPath, 'utf8');
fs.writeFileSync(
  cargoPath,
  cargo.replace(/^version\s*=\s*"[^"]+"/m, `version = "${nextVersion}"`),
  'utf8'
);

// 3. src-tauri/tauri.conf.json
const tauriConf = JSON.parse(fs.readFileSync(tauriConfPath, 'utf8'));
tauriConf.version = nextVersion;
fs.writeFileSync(tauriConfPath, `${JSON.stringify(tauriConf, null, 2)}\n`, 'utf8');

// 4. installer/vapor-setup.iss
if (fs.existsSync(issPath)) {
  const iss = fs.readFileSync(issPath, 'utf8');
  fs.writeFileSync(
    issPath,
    iss.replace(/#define\s+MyAppVersion\s+"[^"]+"/, `#define MyAppVersion "${nextVersion}"`),
    'utf8'
  );
}

// 5. resources/js/services/storage.js (single JS APP_VERSION source)
if (fs.existsSync(storageJsPath)) {
  const storageJs = fs.readFileSync(storageJsPath, 'utf8');
  fs.writeFileSync(
    storageJsPath,
    storageJs.replace(/export const APP_VERSION = '[^']+';/, `export const APP_VERSION = '${nextVersion}';`),
    'utf8'
  );
}

// 6. README.md & README.en.md version links
const updatedReadmes = [];
for (const rp of readmePaths) {
  if (fs.existsSync(rp)) {
    const raw = fs.readFileSync(rp, 'utf8');
    const escapedPrev = prevVersion.replace(/\./g, '\\.');
    const next = raw.replace(new RegExp(`v${escapedPrev}`, 'g'), `v${nextVersion}`);
    fs.writeFileSync(rp, next, 'utf8');
    updatedReadmes.push(`"${rp}"`);
  }
}

const run = (cmd) => {
  console.log(`> ${cmd}`);
  execSync(cmd, { stdio: 'inherit' });
};

run(`git add "${pkgPath}" "${cargoPath}" "${tauriConfPath}" "${issPath}" "${storageJsPath}" ${updatedReadmes.join(' ')}`);
run(`git commit -m "chore(release): ${tag}"`);
run(`git tag -a ${tag} -m "Release ${tag}"`);

const remotes = execSync('git remote', { encoding: 'utf8' }).trim();
if (!remotes) {
  console.log(`\nTag ${tag} created locally. Add a GitHub remote first, then push:`);
  console.log('  git remote add origin https://github.com/<username>/<repo>.git');
  console.log('  git push origin main --follow-tags');
} else {
  run('git push origin main --follow-tags');
  console.log(`\nRelease ${tag} pushed! GitHub Actions is now building Windows, Linux, and macOS installers.`);
}
