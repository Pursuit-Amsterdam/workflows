// The decision of the changed-paths action against a fake `git` on PATH: which
// changes count, what a push does with and without always-on-push, and when
// there is nothing to compare with. When in doubt the answer is `true`: a job
// that runs for nothing costs minutes, a job that wrongly skips lets a change
// through untested.
import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { bash, fakes, lines, script, steps, tempDir } from './steps.ts';

const action = steps('.github/actions/changed-paths/action.yml');
const bin = fakes('changed-paths');

const pr = { EVENT: 'pull_request', BASE: 'develop', BEFORE: '' };
const push = { EVENT: 'push', BASE: '', BEFORE: 'abc123', ALWAYS_ON_PUSH: 'true' };

function decide(env: Record<string, string>, cwd?: string) {
    const dir = tempDir();
    const [log, out] = ['git.log', 'out'].map((f) => join(dir, f));
    writeFileSync(out, '');
    const r = bash(script(action, 'changed'), {
        bin,
        cwd: cwd ?? dir,
        env: { GIT_LOG: log, GITHUB_OUTPUT: out, ALWAYS_ON_PUSH: 'true', ...env },
    });
    const changed = lines(out).find((l) => l.startsWith('changed='));
    return { ...r, changed, git: lines(log).join('\n') };
}

test('a pull request that touches a path: true, diffed against the merge base', () => {
    const r = decide({ ...pr, PATHS: 'web/ sidecar/', FAKE_DIFF: 'README.md\nsidecar/main.py' });
    assert.equal(r.code, 0, r.output);
    assert.equal(r.changed, 'changed=true');
    assert.match(r.git, /^fetch --no-tags origin \+refs\/heads\/develop:refs\/remotes\/origin\/develop$/m);
    assert.match(r.git, /^diff --name-only origin\/develop\.\.\.HEAD$/m);
});

test('a pull request that touches none of the paths: false', () => {
    const r = decide({ ...pr, PATHS: 'web/ sidecar/', FAKE_DIFF: 'README.md\ndocs/plan.md' });
    assert.equal(r.code, 0, r.output);
    assert.equal(r.changed, 'changed=false');
    assert.match(r.output, /no changes under: web\/ sidecar\//);
});

test('a path that only looks like a prefix does not match: web/ is not webapp/', () => {
    const r = decide({ ...pr, PATHS: 'web/', FAKE_DIFF: 'webapp/page.tsx' });
    assert.equal(r.changed, 'changed=false', r.output);
});

test('a path is a literal prefix, never a regex: a dot is a dot', () => {
    const r = decide({ ...pr, PATHS: 'docker-compose.yml', FAKE_DIFF: 'docker-composeXyml' });
    assert.equal(r.changed, 'changed=false', r.output);
});

test('everything from the first * is dropped: docker-compose* matches every compose file', () => {
    const r = decide({ ...pr, PATHS: 'docker-compose*', FAKE_DIFF: 'docker-compose.staging.yml' });
    assert.equal(r.changed, 'changed=true', r.output);
});

test('a path is never a glob: web/* also matches a file that is gone from the checkout', () => {
    const work = tempDir();
    mkdirSync(join(work, 'web'));
    writeFileSync(join(work, 'web', 'app.ts'), '');
    const r = decide({ ...pr, PATHS: 'web/*', FAKE_DIFF: 'web/removed.ts' }, work);
    assert.equal(r.changed, 'changed=true', r.output);
});

test('paths may be separated by newlines, as in a YAML block', () => {
    const r = decide({ ...pr, PATHS: 'web/\n  pnpm-lock.yaml\n', FAKE_DIFF: 'pnpm-lock.yaml' });
    assert.equal(r.changed, 'changed=true', r.output);
});

test('no paths: always true, without looking at git', () => {
    for (const PATHS of ['', '  \n ']) {
        const r = decide({ ...pr, PATHS, FAKE_DIFF: 'README.md' });
        assert.equal(r.changed, 'changed=true', r.output);
        assert.equal(r.git, '', 'git is not called');
    }
});

test('a push: true by default, without looking at git', () => {
    const r = decide({ ...push, PATHS: 'web/', FAKE_DIFF: 'README.md' });
    assert.equal(r.changed, 'changed=true', r.output);
    assert.equal(r.git, '');
});

test('a push with always-on-push false: diffed against the commit before the push', () => {
    const r = decide({ ...push, ALWAYS_ON_PUSH: 'false', PATHS: 'web/', FAKE_DIFF: 'README.md' });
    assert.equal(r.changed, 'changed=false', r.output);
    assert.match(r.git, /^diff --name-only abc123 HEAD$/m);
    assert.doesNotMatch(r.git, /^fetch/m, 'a push fetches no base branch');

    const hit = decide({ ...push, ALWAYS_ON_PUSH: 'false', PATHS: 'web/', FAKE_DIFF: 'web/page.tsx' });
    assert.equal(hit.changed, 'changed=true', hit.output);
});

test('a push of a new branch, or a before that is not in the history: true', () => {
    const base = { ...push, ALWAYS_ON_PUSH: 'false', PATHS: 'web/', FAKE_DIFF: 'README.md' };
    assert.equal(decide({ ...base, BEFORE: '0000000000000000000000000000000000000000' }).changed, 'changed=true');
    assert.equal(decide({ ...base, BEFORE: '' }).changed, 'changed=true');
    assert.equal(decide({ ...base, FAKE_MISSING: '1' }).changed, 'changed=true', 'a force push');
});

test('an event without a base (workflow_dispatch): true', () => {
    const r = decide({ EVENT: 'workflow_dispatch', BASE: '', BEFORE: '', PATHS: 'web/', FAKE_DIFF: 'README.md' });
    assert.equal(r.changed, 'changed=true', r.output);
    assert.equal(r.git, '');
});

test('a shallow checkout fails with a clear error instead of guessing', () => {
    const r = decide({ ...pr, PATHS: 'web/', FAKE_DIFF: 'README.md', FAKE_SHALLOW: 'true' });
    assert.notEqual(r.code, 0);
    assert.match(r.output, /fetch-depth: 0/);
    assert.equal(r.changed, undefined, 'no answer is written');
});
