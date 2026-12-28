// setup-consumer as a whole, against a fake GitHub (github-fake.ts): which
// checks a branch requires afterwards. Run: node --test tests/setup-consumer.test.ts
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { test } from 'node:test';

const root = join(import.meta.dirname, '..');
const W = 'Pursuit-Amsterdam/workflows/.github/workflows';
const REPO = '/repos/Pursuit-Amsterdam/app';

const checkPr = `on: pull_request\njobs:\n    run-check-pr:\n        uses: ${W}/check-pr.yml@v2\n`;
const ci = (job: string, own = ''): string => `name: Continuous Integration\non: [push, pull_request]\njobs:\n    ${job}:\n        uses: ${W}/ci.yml@v2\n${own}`;
const INFRA = '    infra:\n        runs-on: ubuntu-latest\n        steps:\n            - run: terraform validate\n';

const checks = (id: number, branch: string, contexts: string[]) => ({
    id,
    name: `protect ${branch} (checks, no bypass)`,
    target: 'branch',
    enforcement: 'active',
    bypass_actors: [],
    conditions: { ref_name: { include: [`refs/heads/${branch}`], exclude: [] } },
    rules: [
        {
            type: 'required_status_checks',
            parameters: { do_not_enforce_on_create: false, strict_required_status_checks_policy: false, required_status_checks: contexts.map(context => ({ context, integration_id: 15368 })) },
        },
    ],
});

interface Setup {
    /** Workflow files by ref. */
    files: Record<string, Record<string, string>>;
    /** Required checks now, by branch. */
    required: Record<string, string[]>;
    pr?: unknown;
}

function run(args: string[], s: Setup): { status: number | null; out: string; required: Record<string, string[]>; writes: string[] } {
    const rulesets = Object.entries(s.required).map(([branch, contexts], i) => checks(i + 1, branch, contexts));
    const rest: Record<string, unknown> = {
        [REPO]: { default_branch: 'main' },
        [`${REPO}/branches/develop`]: {},
        [`${REPO}/rulesets`]: rulesets.map(({ id, name, target }) => ({ id, name, target })),
        ...Object.fromEntries(rulesets.map(r => [`${REPO}/rulesets/${r.id}`, r])),
        ...(s.pr ? { [`${REPO}/pulls/7`]: s.pr } : {}),
    };
    const workflows = Object.fromEntries(Object.entries(s.files).map(([ref, files]) => [`app@${ref}`, files]));
    const r = spawnSync(process.execPath, ['--import', join(root, 'tests/github-fake.ts'), join(root, 'scripts/setup-consumer.ts'), ...args], {
        encoding: 'utf8',
        env: { ...process.env, GH_TOKEN: 'fake', FAKE_GITHUB: JSON.stringify({ rest, workflows }) },
    });
    const writes = r.stdout.split('\n').filter(l => l.startsWith('WRITE '));
    // What the branches require after the run: what was sent, else what was there.
    const required = { ...s.required };
    for (const w of writes) {
        const m = /^WRITE PUT \S+\/rulesets\/(\d+) (.*)$/.exec(w);
        if (!m) continue;
        const branch = Object.keys(s.required)[Number(m[1]) - 1]!;
        const body = JSON.parse(m[2]!) as { rules: { parameters: { required_status_checks: { context: string }[] } }[] };
        required[branch] = body.rules.flatMap(x => x.parameters.required_status_checks.map(c => c.context));
    }
    return { status: r.status, out: r.stdout + r.stderr, required, writes };
}

const NOW = ['run-check-pr / pipeline', 'run-ci / pipeline'];

test('an own check that is required stays required', () => {
    const files = { 'ci.yml': ci('run-ci', INFRA), 'check-pr.yml': checkPr };
    const r = run(['app', '--apply'], { files: { main: files, develop: files }, required: { main: ['infra', ...NOW], develop: ['infra', ...NOW] } });
    assert.equal(r.status, 0, r.out);
    assert.deepEqual(r.required, { main: ['infra', ...NOW], develop: ['infra', ...NOW] });
    assert.match(r.out, /note +main: own check 'infra' stays required/);
});

test('an own check stays when another check in the ruleset changes', () => {
    const files = { 'ci.yml': ci('run-ci', INFRA), 'check-pr.yml': checkPr };
    const r = run(['app', '--apply'], { files: { main: files, develop: files }, required: { main: ['infra', 'web-ci / pipeline'], develop: ['infra', ...NOW] } });
    assert.deepEqual(r.required.main, ['infra', ...NOW]);
    assert.match(r.out, /note +main: check 'web-ci \/ pipeline' is no longer required: no job produces it/);
});

test('--checks-from: only the base branch of the PR gets the new names', () => {
    const old = { 'ci.yml': ci('web-ci'), 'check-pr.yml': checkPr };
    const before = ['run-check-pr / pipeline', 'web-ci / pipeline'];
    const setup: Setup = {
        files: { main: old, develop: old, 'feature/v2': { 'ci.yml': ci('run-ci'), 'check-pr.yml': checkPr } },
        required: { main: before, develop: before },
        pr: { state: 'open', head: { ref: 'feature/v2', repo: { full_name: 'Pursuit-Amsterdam/app' } }, base: { ref: 'develop' } },
    };
    const r = run(['app', '--checks-from', '7', '--apply'], setup);
    assert.equal(r.status, 0, r.out);
    assert.deepEqual(r.required, { main: before, develop: NOW });
    assert.equal(r.writes.some(w => !w.includes('/rulesets')), false, 'only rulesets are touched');
    assert.match(r.out, /merge #7 right after this: other open PRs to develop/);

    const dry = run(['app', '--checks-from', '7'], setup);
    assert.deepEqual(dry.writes, []);
    assert.match(dry.out, /dry run/);
});

test('--checks-from: a closed PR changes nothing', () => {
    const files = { 'ci.yml': ci('run-ci'), 'check-pr.yml': checkPr };
    const pr = { state: 'closed', head: { ref: 'feature/v2', repo: { full_name: 'Pursuit-Amsterdam/app' } }, base: { ref: 'develop' } };
    const r = run(['app', '--checks-from', '7', '--apply'], { files: { main: files, develop: files, 'feature/v2': files }, required: { main: [], develop: [] }, pr });
    assert.equal(r.status, 2);
    assert.deepEqual(r.writes, []);
});
