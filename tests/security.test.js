'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const repoRoot = path.resolve(__dirname, '..');

function listRepoFiles(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === '.git' || entry.name === 'node_modules') continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      listRepoFiles(full, out);
    } else {
      out.push(full);
    }
  }
  return out;
}

test('plugin manifests and package.json stay synchronised', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(repoRoot, 'package.json'), 'utf8'));
  const rootPlugin = JSON.parse(fs.readFileSync(path.join(repoRoot, 'plugin.json'), 'utf8'));
  const claudePlugin = JSON.parse(fs.readFileSync(path.join(repoRoot, '.claude-plugin', 'plugin.json'), 'utf8'));

  assert.equal(rootPlugin.name, pkg.name);
  assert.equal(claudePlugin.name, pkg.name);
  assert.equal(rootPlugin.version, pkg.version);
  assert.equal(claudePlugin.version, pkg.version);
});

test('SKILL.md exists with valid YAML frontmatter matching plugin name', () => {
  const skillPath = path.join(repoRoot, 'skills', 'au-tax-return-assistant', 'SKILL.md');
  assert.ok(fs.existsSync(skillPath), 'SKILL.md must exist');
  const content = fs.readFileSync(skillPath, 'utf8');
  assert.match(content, /^---\r?\nname:\s*au-tax-return-assistant\r?\ndescription:\s*.+\r?\n---/);
});

test('repository contains zero secrets, personal workstation paths, or unsafe eval patterns', () => {
  const files = listRepoFiles(repoRoot);
  const forbiddenEverywhere = [
    /C:\\Users\\/i,
    /D:\\Workspaces\\/i,
    /ghp_[A-Za-z0-9]{20,}/,
    /sk-[A-Za-z0-9]{20,}/,
  ];
  const forbiddenInCode = [/\beval\s*\(/];

  for (const file of files) {
    if (path.basename(file) === 'security.test.js') continue;
    const text = fs.readFileSync(file, 'utf8');
    for (const rx of forbiddenEverywhere) {
      assert.doesNotMatch(text, rx, `Forbidden pattern ${rx} found in ${path.relative(repoRoot, file)}`);
    }
    if (/\.(?:js|mjs|cjs)$/i.test(file)) {
      for (const rx of forbiddenInCode) {
        assert.doesNotMatch(text, rx, `Forbidden code pattern ${rx} found in ${path.relative(repoRoot, file)}`);
      }
    }
  }
});
