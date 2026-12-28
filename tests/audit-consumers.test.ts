// audit-consumers as a whole, against a fake GitHub (github-fake.ts).
// Run: node --test tests/audit-consumers.test.ts
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { test } from 'node:test';

const root = join(import.meta.dirname, '..');
const V1 = 'on: pull_request\njobs:\n    ci:\n        uses: Pursuit-Amsterdam/workflows/.github/workflows/web-ci.yml@main\n';

test('a repo on v1 gets one line, which names the files and the skill that migrates it', () => {
    const answers = {
        rest: { '/orgs/Pursuit-Amsterdam/teams/senior-developers/members': [{ login: 'senior' }], '/repos/Pursuit-Amsterdam/app': { default_branch: 'main' } },
        workflows: { 'app@main': { 'web.yml': V1 } },
    };
    const r = spawnSync(process.execPath, ['--import', join(root, 'tests/github-fake.ts'), join(root, 'scripts/audit-consumers.ts'), 'app'], {
        encoding: 'utf8',
        env: { ...process.env, GH_TOKEN: 'fake', FAKE_GITHUB: JSON.stringify(answers) },
    });
    const lines = r.stdout.split('\n').filter(l => l.startsWith('app '));
    assert.equal(lines.length, 1, r.stdout + r.stderr);
    assert.match(lines[0]!, /^app +version +on v1 \(web\.yml\): migrate with the skill \/pursuit-workflows$/);
    assert.equal(r.status, 1);
});
