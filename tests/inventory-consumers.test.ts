// inventory-consumers as a whole, against a fake GitHub (github-fake.ts).
// Run: node --test tests/inventory-consumers.test.ts
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { test } from 'node:test';

const root = join(import.meta.dirname, '..');
const CI = 'on: pull_request\njobs:\n    run-ci:\n        uses: Pursuit-Amsterdam/workflows/.github/workflows/ci.yml@v2\n    infra:\n        steps:\n            - run: terraform validate\n';

function run(repos: string[], rest: Record<string, unknown>, workflows: Record<string, unknown>, limited: string[] = []): { status: number | null; out: string } {
    const all = { ...Object.fromEntries(repos.map(r => [`/repos/Pursuit-Amsterdam/${r}`, { default_branch: 'main' }])), ...rest };
    const r = spawnSync(process.execPath, ['--import', join(root, 'tests/github-fake.ts'), join(root, 'scripts/inventory-consumers.ts'), ...repos], {
        encoding: 'utf8',
        env: { ...process.env, GH_TOKEN: 'fake', FAKE_GITHUB: JSON.stringify({ rest: all, workflows, limited }) },
    });
    return { status: r.status, out: r.stdout + r.stderr };
}

test('a repo that GitHub refuses is a note, and the others still show', () => {
    const r = run(['locked', 'app'], {}, { 'locked@main': null, 'app@main': { 'ci.yml': CI } });
    assert.equal(r.status, 0, r.out);
    assert.match(r.out, /locked +note +cannot read repo: .*Resource not accessible/);
    assert.match(r.out, /app +job +ci\.yml › infra/);
});

test('a check required by classic protection counts without admin, which hides the protection itself', () => {
    const branch = { protected: true, protection: { enabled: true, required_status_checks: { contexts: ['infra'] } } };
    const r = run(['app'], { '/repos/Pursuit-Amsterdam/app/branches/main': branch, '/repos/Pursuit-Amsterdam/app/rules/branches/main': [] }, { 'app@main': { 'ci.yml': CI } });
    assert.match(r.out, /ci\.yml › infra {2}on pull_request {2}required /);
});

test('a used-up rate limit is not "nothing there": the note names it, and the summary says the count is incomplete', () => {
    const r = run(['limited', 'app'], {}, { 'app@main': { 'ci.yml': CI } }, ['/repos/Pursuit-Amsterdam/limited']);
    assert.match(r.out, /limited +note +cannot read repo: .*rate limit/);
    assert.match(r.out, /in 1 of 1 consumer repo\(s\)\.\n1 repo\(s\) could not be read: these numbers are incomplete\./);
});

test('a rate limit halfway a repo is not "no rules" either', () => {
    const r = run(['app'], { '/repos/Pursuit-Amsterdam/app/branches/main': {} }, { 'app@main': { 'ci.yml': CI } }, ['/repos/Pursuit-Amsterdam/app/rules/branches/main']);
    assert.match(r.out, /app +note +cannot read repo: .*rate limit/);
});

test('a round over every repo stops when the list of repos itself is refused', () => {
    const r = run([], {}, {}, ['/orgs/Pursuit-Amsterdam/repos']);
    assert.notEqual(r.status, 0, r.out);
    assert.match(r.out, /rate limit/);
});

test('a complete round says nothing about being incomplete', () => {
    const r = run(['app'], {}, { 'app@main': { 'ci.yml': CI } });
    assert.doesNotMatch(r.out, /incomplete/);
});
