// What Dependabot needs to run, and to land its PRs where check-pr lets them in.
// Run: node --test scripts/lib/
import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
    alertFinding,
    cadenceFindings,
    credentiallessFindings,
    defaultRegistryFinding,
    dependabotBase,
    hasDefaultRegistry,
    npmrcEnvAuthFinding,
    npmrcPaths,
    parseDependabot,
    probingUpdates,
    registryPathFindings,
    targetBranchFindings,
    usesPrivatePackages,
} from './dependabot.ts';

const GITHUB = `
registries:
    github-npm:
        type: npm-registry
        url: https://npm.pkg.github.com
        token: \${{ secrets.CUSTOM_GITHUB_TOKEN }}
`;
const NPM_UPDATE = (extra = '') => `
updates:
    - package-ecosystem: npm
      directory: /
${extra}      schedule:
          interval: weekly
      registries:
          - github-npm
`;

test('parseDependabot: updates with their directories, target branch, registries, interval and group', () => {
    const d = parseDependabot(`version: 2
${GITHUB}
updates:
    - package-ecosystem: npm
      directories: ['/', '/apps/web']
      target-branch: develop
      registries: '*'
      schedule:
          interval: quarterly
      groups:
          dependencies:
              patterns: ['*']
    - package-ecosystem: github-actions
      directory: /
`);
    assert.deepEqual(d.updates, [
        { ecosystem: 'npm', directories: ['/', '/apps/web'], targetBranch: 'develop', registries: '*', interval: 'quarterly', groupsAll: true },
        { ecosystem: 'github-actions', directories: ['/'], targetBranch: null, registries: [], interval: null, groupsAll: false },
    ]);
    assert.deepEqual(d.registries, [{ name: 'github-npm', type: 'npm-registry', url: 'https://npm.pkg.github.com', token: '${{ secrets.CUSTOM_GITHUB_TOKEN }}', hasCredentials: true, replacesBase: false }]);
});

test('parseDependabot: an empty file has no updates and no registries; invalid YAML throws', () => {
    assert.deepEqual(parseDependabot(''), { updates: [], registries: [] });
    assert.throws(() => parseDependabot('updates: [\n'));
});

// check-pr: dependabot/* goes into develop, or into the default branch when there is no develop.
test('dependabotBase: develop when the repo has it, else the default branch', () => {
    assert.equal(dependabotBase('main', true), 'develop');
    assert.equal(dependabotBase('main', false), 'main');
    assert.equal(dependabotBase('develop', true), 'develop');
});

test('targetBranchFindings: no target-branch in a repo with develop sends the PRs to main', () => {
    assert.deepEqual(targetBranchFindings(parseDependabot(GITHUB + NPM_UPDATE()), 'main', true), [
        'npm in /: PRs go to main, check-pr lets dependabot/* into develop only: set target-branch: develop',
    ]);
});

test('targetBranchFindings: target-branch develop in a repo with develop is right', () => {
    assert.deepEqual(targetBranchFindings(parseDependabot(GITHUB + NPM_UPDATE('      target-branch: develop\n')), 'main', true), []);
});

test('targetBranchFindings: without develop the default branch is right, and target-branch develop is not', () => {
    assert.deepEqual(targetBranchFindings(parseDependabot(GITHUB + NPM_UPDATE()), 'main', false), []);
    assert.deepEqual(targetBranchFindings(parseDependabot(GITHUB + NPM_UPDATE('      target-branch: develop\n')), 'main', false), [
        'npm in /: PRs go to develop, check-pr lets dependabot/* into main only: remove target-branch',
    ]);
});

test('targetBranchFindings: every update counts, github-actions too', () => {
    const d = parseDependabot(`updates:
    - package-ecosystem: npm
      directory: /
      target-branch: develop
    - package-ecosystem: github-actions
      directory: /
`);
    assert.deepEqual(targetBranchFindings(d, 'main', true), ['github-actions in /: PRs go to main, check-pr lets dependabot/* into develop only: set target-branch: develop']);
});

// Dependabot rejects an npm-registry without credentials: '#/registries/npm/ did not match
// one or more of the required schemas', and the whole file with it (big-chef-webapp #13).
test('credentiallessFindings: an npm-registry without a token or username invalidates the file', () => {
    const d = parseDependabot(`registries:
    npm:
        type: npm-registry
        url: https://registry.npmjs.org/
    private:
        type: npm-registry
        url: https://npm.example.com
${GITHUB.split('\n').slice(2).join('\n')}`);
    assert.deepEqual(credentiallessFindings(d), [
        "registry 'npm' (https://registry.npmjs.org/) has no token or username: Dependabot rejects the whole dependabot.yml and never runs; remove it, registry.npmjs.org needs no entry",
        "registry 'private' (https://npm.example.com) has no token or username: Dependabot rejects the whole dependabot.yml and never runs; give it a token",
    ]);
});

test('credentiallessFindings: a username and password count as credentials', () => {
    const d = parseDependabot(`registries:
    private:
        type: npm-registry
        url: https://npm.example.com
        username: ci
        password: \${{ secrets.NPM_PASSWORD }}
`);
    assert.deepEqual(credentiallessFindings(d), []);
});

// Without a default registry in .npmrc, Dependabot asks the registries an update lists first,
// for every package (dependabot-core, registry_finder.rb: first_registry_with_dependency_details).
test('probingUpdates: an npm update that lists a private registry', () => {
    assert.equal(probingUpdates(parseDependabot(GITHUB + NPM_UPDATE())).length, 1);
});

test('probingUpdates: not when the update lists no registry, only npmjs, or a registry with replaces-base', () => {
    assert.deepEqual(probingUpdates(parseDependabot(`${GITHUB}
updates:
    - package-ecosystem: npm
      directory: /
`)), []);
    assert.deepEqual(probingUpdates(parseDependabot(`registries:
    npmjs:
        type: npm-registry
        url: https://registry.npmjs.org
        token: \${{ secrets.NPM_TOKEN }}
updates:
    - package-ecosystem: npm
      directory: /
      registries: [npmjs]
`)), []);
    assert.deepEqual(probingUpdates(parseDependabot(`registries:
    mirror:
        type: npm-registry
        url: https://npm.example.com
        token: \${{ secrets.MIRROR_TOKEN }}
        replaces-base: true
updates:
    - package-ecosystem: npm
      directory: /
      registries: [mirror]
`)), []);
});

test('probingUpdates: registries "*" counts, other ecosystems do not', () => {
    const d = parseDependabot(`${GITHUB}
updates:
    - package-ecosystem: npm
      directory: /
      registries: '*'
    - package-ecosystem: docker
      directory: /
      registries: '*'
`);
    assert.deepEqual(probingUpdates(d).map(p => p.update.ecosystem), ['npm']);
});

// dependabot-core file_fetcher.rb: .npmrc in the update's directory, else the nearest parent.
test('npmrcPaths: the directory first, then each parent up to the root', () => {
    assert.deepEqual(npmrcPaths('/'), ['.npmrc']);
    assert.deepEqual(npmrcPaths('/frontend'), ['frontend/.npmrc', '.npmrc']);
    assert.deepEqual(npmrcPaths('/apps/web/'), ['apps/web/.npmrc', 'apps/.npmrc', '.npmrc']);
});

test('hasDefaultRegistry: a registry= line, not a scoped one or a comment', () => {
    assert.equal(hasDefaultRegistry('registry=https://registry.npmjs.org/\n'), true);
    assert.equal(hasDefaultRegistry('# x\nregistry = https://registry.npmjs.org/\n'), true);
    assert.equal(hasDefaultRegistry('@pursuit-amsterdam:registry=https://npm.pkg.github.com\nalways-auth=true\n'), false);
    assert.equal(hasDefaultRegistry('# registry=https://registry.npmjs.org/\n'), false);
    assert.equal(hasDefaultRegistry(null), false);
});

test('defaultRegistryFinding: names the file, the branch and the fix', () => {
    const [p] = probingUpdates(parseDependabot(GITHUB + NPM_UPDATE()));
    assert.deepEqual(p.urls, ['https://npm.pkg.github.com']);
    assert.equal(
        defaultRegistryFinding(p, '/', 'develop', '.npmrc'),
        'npm in /: .npmrc on develop names no default registry, so Dependabot asks https://npm.pkg.github.com first for every package, and GitHub Packages answers slowly, stale or with a 404, so the runs fail or time out: add registry=https://registry.npmjs.org/',
    );
    assert.match(defaultRegistryFinding(p, '/frontend', 'main', null), /^npm in \/frontend: no \.npmrc on main names a default registry, so Dependabot asks https:\/\/npm\.pkg\.github\.com first/);
});

// A registry URL with a path (Task 33, step 5b): the requests for @pursuit-amsterdam/*
// never match it, so Dependabot leaves the token unused and sends its own (403).
const WITH_PATH = GITHUB.replace('url: https://npm.pkg.github.com', 'url: https://npm.pkg.github.com/Pursuit-Amsterdam');

test('registryPathFindings: a GitHub Packages URL with a path', () => {
    assert.deepEqual(registryPathFindings(parseDependabot(WITH_PATH + NPM_UPDATE())), [
        "registry 'github-npm' (https://npm.pkg.github.com/Pursuit-Amsterdam) has a path: Dependabot then does not send its token for @pursuit-amsterdam/* but its own, which gets a 403 where the package does not grant this repo access: use url: https://npm.pkg.github.com",
    ]);
});

test('registryPathFindings: not for the plain URL, with or without a slash, or another registry', () => {
    assert.deepEqual(registryPathFindings(parseDependabot(GITHUB + NPM_UPDATE())), []);
    assert.deepEqual(registryPathFindings(parseDependabot(GITHUB.replace('npm.pkg.github.com', 'npm.pkg.github.com/') + NPM_UPDATE())), []);
    assert.deepEqual(registryPathFindings(parseDependabot(GITHUB.replace('https://npm.pkg.github.com', 'https://registry.example.com/team') + NPM_UPDATE())), []);
});

// _authToken=${VAR} in .npmrc (pursuit-projects-dashboard): Dependabot has no such
// variable, so it sends an empty token (401). CI appends its own line (setup-node-pnpm).
const ENV_AUTH = '//npm.pkg.github.com/:_authToken=${NPM_TOKEN}';

test('npmrcEnvAuthFinding: an auth line that reads an environment variable', () => {
    assert.equal(
        npmrcEnvAuthFinding(`@pursuit-amsterdam:registry=https://npm.pkg.github.com\n${ENV_AUTH}\n`, '.npmrc', 'develop'),
        '.npmrc on develop: //npm.pkg.github.com/:_authToken=${NPM_TOKEN} reads NPM_TOKEN, which Dependabot does not have, so it sends an empty token and the private packages fail: remove the line (CI adds its own; locally, put the token in ~/.npmrc)',
    );
});

test('npmrcEnvAuthFinding: nothing for no file, a comment, or no auth line', () => {
    assert.equal(npmrcEnvAuthFinding(null, '.npmrc', 'main'), null);
    assert.equal(npmrcEnvAuthFinding(`# ${ENV_AUTH}\n`, '.npmrc', 'main'), null);
    assert.equal(npmrcEnvAuthFinding('registry=https://registry.npmjs.org/\n', '.npmrc', 'main'), null);
});

// The audit asks for a GitHub Packages registry only where a package.json uses
// @pursuit-amsterdam/* (intersekse-website has none, and no registry, on purpose).
test('usesPrivatePackages: a @pursuit-amsterdam dependency or devDependency', () => {
    assert.equal(usesPrivatePackages([JSON.stringify({ devDependencies: { '@pursuit-amsterdam/eslint-config': '^2.0.0' } })]), true);
    assert.equal(usesPrivatePackages(['{}', JSON.stringify({ dependencies: { '@pursuit-amsterdam/web-essentials': '^1.0.0' } })]), true);
});

test('usesPrivatePackages: not for public packages only, no package.json, or invalid JSON', () => {
    assert.equal(usesPrivatePackages([JSON.stringify({ dependencies: { next: '16.0.0', '@types/node': '22.0.0' } })]), false);
    assert.equal(usesPrivatePackages([]), false);
    assert.equal(usesPrivatePackages(['{ not json']), false);
});

// Alerts (Task 33, option A): on in every repo; the audit names the open critical and high ones.
test('alertFinding: nothing open is no finding', () => {
    assert.equal(alertFinding([]), null);
});

test('alertFinding: counts per severity, most severe first', () => {
    assert.equal(
        alertFinding(['high', 'critical', 'high']),
        '3 open Dependabot alerts (1 critical, 2 high) on the default branch: fix them with a hotfix/* PR, or dismiss them with a reason',
    );
    assert.equal(alertFinding(['high']), '1 open Dependabot alert (1 high) on the default branch: fix it with a hotfix/* PR, or dismiss it with a reason');
});

// The standard: one pull request per update entry, once a quarter (decided December 29, 2026).
const CADENCE = (interval: string, groups = '') => parseDependabot(`
updates:
    - package-ecosystem: npm
      directory: /
      schedule:
          interval: ${interval}
${groups}`);
const ALL = "      groups:\n          dependencies:\n              patterns: ['*']\n";

test('cadenceFindings: quarterly with a group for everything is right', () => {
    assert.deepEqual(cadenceFindings(CADENCE('quarterly', ALL)), []);
});

test('cadenceFindings: weekly without a group names both', () => {
    assert.deepEqual(cadenceFindings(CADENCE('weekly')), [
        "npm in /: runs weekly, and opens a pull request per package: set interval: quarterly, and a group with patterns: ['*']",
    ]);
});

test('cadenceFindings: only what is off', () => {
    assert.deepEqual(cadenceFindings(CADENCE('monthly', ALL)), ['npm in /: runs monthly: set interval: quarterly']);
    assert.deepEqual(cadenceFindings(CADENCE('quarterly')), ["npm in /: opens a pull request per package: set a group with patterns: ['*']"]);
});

test('cadenceFindings: a group for part of the updates leaves the rest one by one', () => {
    for (const limit of ["patterns: ['react*']", "patterns: ['*']\n              update-types: [minor, patch]", "patterns: ['*']\n              dependency-type: production", "patterns: ['*']\n              exclude-patterns: ['next']"]) {
        const d = CADENCE('quarterly', `      groups:\n          some:\n              ${limit}\n`);
        assert.equal(cadenceFindings(d).length, 1, limit);
    }
});

test('cadenceFindings: rarer than quarterly is fine', () => {
    for (const interval of ['semiannually', 'yearly']) assert.deepEqual(cadenceFindings(CADENCE(interval, ALL)), []);
});
