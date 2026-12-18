#!/usr/bin/env node
/**
 * Compiles the current working stage and publishes an independent, non-overwriting
 * static web build into releases/<version>/ along with releases/VERSIONS.json.
 *
 * Usage: node scripts/release.mjs <version-slug> "<summary>"
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const ROOT = process.cwd();
const RELEASES_DIR = path.join(ROOT, 'releases');
const version = process.argv[2];
const summary = process.argv[3] || 'Compiled playable release';

if (!version || !/^[a-zA-Z0-9._-]+$/.test(version)) {
  console.error('Usage: node scripts/release.mjs <version-slug> "<summary>"');
  process.exit(1);
}

const targetDir = path.join(RELEASES_DIR, version);
if (fs.existsSync(targetDir)) {
  console.error(`Refusing to overwrite existing release directory: releases/${version}`);
  process.exit(1);
}

console.log(`Building production bundle for release ${version}...`);
execFileSync('npx', ['tsc'], { stdio: 'inherit', cwd: ROOT });
execFileSync('npx', ['vite', 'build', '--base=./'], { stdio: 'inherit', cwd: ROOT });

fs.mkdirSync(RELEASES_DIR, { recursive: true });
fs.cpSync(path.join(ROOT, 'dist'), targetDir, { recursive: true });

let gitCommit = 'uncommitted';
try {
  gitCommit = execFileSync('git', ['rev-parse', '--short', 'HEAD'], { cwd: ROOT }).toString().trim();
} catch {
  // ignore
}

const versionsFile = path.join(RELEASES_DIR, 'VERSIONS.json');
let versions = [];
if (fs.existsSync(versionsFile)) {
  try {
    versions = JSON.parse(fs.readFileSync(versionsFile, 'utf8'));
  } catch {
    versions = [];
  }
}

versions.push({
  version,
  summary,
  gitCommit,
  releasedAt: new Date().toISOString(),
  path: `releases/${version}/`,
  serveCommand: `npx vite preview --outDir releases/${version} --port 4173`,
});

fs.writeFileSync(versionsFile, JSON.stringify(versions, null, 2));

const mdLines = [
  '# Independent Compiled Game Releases',
  '',
  'Each working milestone is compiled into its own standalone folder and never overwritten.',
  '',
  '| Version | Summary | Commit | Play Command |',
  '| --- | --- | --- | --- |',
  ...versions.map(
    (v) =>
      `| \`${v.version}\` | ${v.summary} | \`${v.gitCommit}\` | \`python3 -m http.server 8080 -d releases/${v.version}\` |`,
  ),
  '',
];
fs.writeFileSync(path.join(RELEASES_DIR, 'README.md'), mdLines.join('\n'));
console.log(`\nReleased successfully to releases/${version}/!`);
