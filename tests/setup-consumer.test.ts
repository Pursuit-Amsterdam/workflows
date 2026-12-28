// setup-consumer as a whole, against a fake GitHub (github-fake.ts): which
// checks a branch requires afterwards, and whether the package token goes. Run: node --test tests/setup-consumer.test.ts
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { test } from 'node:test';

const root = join(import.meta.dirname, '..');
const W = 'Pursuit-Amsterdam/workflows/.github/workflows';
const REPO = '/repos/Pursuit-Amsterdam/app';
const MERGE = 'refs/pull/7/merge';

const checkPr = `on: pull_request\njobs:\n    run-check-pr:\n        uses: ${W}/check-pr.yml@v2\n`;
const ci = (job: string, own = ''): string => `name: Continuous Integration\non: [push, pull_request]\njobs:\n    ${job}:\n        uses: ${W}/ci.yml@v2\n${own}`;
const own = (id: string): string => `    ${id}:\n        runs-on: ubuntu-latest\n        steps:\n            - run: terraform validate\n`;
const BROKEN = 'jobs: [';

type Files = Record<string, string | null>;
const v2 = (extra = ''): Files => ({ 'ci.yml': ci('run-ci', extra), 'check-pr.yml': checkPr });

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
    /** Workflow files by ref; a repo has develop when it is in here. */
    files: Record<string, Files>;
    /** Checks the rulesets require now, by branch. */
    required?: Record<string, string[]>;
    /** Checks the classic branch protection requires now, by branch. */
    classic?: Record<string, string[]>;
    pr?: Record<string, unknown>;
    /** A ruleset is in the list, but its detail cannot be read. */
    hiddenRulesets?: boolean;
    /** The environments that have CUSTOM_GITHUB_TOKEN, next to the repo secret. */
    tokenOn?: string[];
}
interface Outcome {
    status: number | null;
    out: string;
    /** What the rulesets require after the run: what was sent, else what was there. */
    required: Record<string, string[]>;
    /** The branches whose ruleset wants a PR to be up to date with its base. */
    strict: string[];
    /** The branches whose classic protection was removed. */
    unprotected: string[];
    writes: string[];
}

function run(args: string[], s: Setup): Outcome {
    const now = s.required ?? {};
    const rulesets = Object.entries(now).map(([branch, contexts], i) => checks(i + 1, branch, contexts));
    const rest: Record<string, unknown> = {
        [REPO]: { default_branch: 'main' },
        ...(s.files.develop ? { [`${REPO}/branches/develop`]: {} } : {}),
        [`${REPO}/rulesets`]: rulesets.map(({ id, name, target }) => ({ id, name, target })),
        ...(s.hiddenRulesets ? {} : Object.fromEntries(rulesets.map(r => [`${REPO}/rulesets/${r.id}`, r]))),
        ...Object.fromEntries(
            Object.entries(s.classic ?? {}).map(([branch, contexts]) => [`${REPO}/branches/${branch}/protection`, { required_status_checks: { checks: contexts.map(context => ({ context })) } }]),
        ),
        ...(s.tokenOn
            ? {
                  [`${REPO}/actions/secrets`]: { secrets: [{ name: 'CUSTOM_GITHUB_TOKEN' }] },
                  [`${REPO}/environments`]: { environments: s.tokenOn.map(name => ({ name, deployment_branch_policy: null })) },
                  ...Object.fromEntries(s.tokenOn.map(e => [`${REPO}/environments/${e}/secrets`, { secrets: [{ name: 'CUSTOM_GITHUB_TOKEN' }] }])),
              }
            : {}),
        ...(s.pr ? { [`${REPO}/pulls/7`]: { state: 'open', mergeable: true, head: { ref: 'feature/v2', repo: { full_name: 'Pursuit-Amsterdam/app' } }, base: { ref: 'develop' }, ...s.pr } } : {}),
    };
    const workflows = Object.fromEntries(Object.entries(s.files).map(([ref, files]) => [`app@${ref}`, files]));
    const r = spawnSync(process.execPath, ['--import', join(root, 'tests/github-fake.ts'), join(root, 'scripts/setup-consumer.ts'), ...args], {
        encoding: 'utf8',
        env: { ...process.env, GH_TOKEN: 'fake', FAKE_GITHUB: JSON.stringify({ rest, workflows }) },
    });
    const o: Outcome = { status: r.status, out: r.stdout + r.stderr, required: { ...now }, strict: [], unprotected: [], writes: r.stdout.split('\n').filter(l => l.startsWith('WRITE ')) };
    for (const w of o.writes) {
        const [, method, path, body] = /^WRITE (\S+) (\S+) (.*)$/.exec(w)!;
        const classic = /\/branches\/([^/]+)\/protection$/.exec(path!)?.[1];
        if (method === 'DELETE' && classic) o.unprotected.push(classic);
        if (!path!.includes('/rulesets')) continue;
        const sent = JSON.parse(body!) as { name: string; rules: { type: string; parameters: { strict_required_status_checks_policy: boolean; required_status_checks: { context: string }[] } }[] };
        const branch = /^protect (\S+) \(checks/.exec(sent.name)?.[1];
        const rule = sent.rules.find(x => x.type === 'required_status_checks');
        if (!branch || !rule) continue;
        o.required[branch] = rule.parameters.required_status_checks.map(c => c.context);
        if (rule.parameters.strict_required_status_checks_policy) o.strict.push(branch);
    }
    return o;
}

const NOW = ['run-check-pr / pipeline', 'run-ci / pipeline'];

test('an own check that is required stays required', () => {
    const files = v2(own('infra'));
    const r = run(['app', '--apply'], { files: { main: files, develop: files }, required: { main: ['infra', ...NOW], develop: ['infra', ...NOW] } });
    assert.equal(r.status, 0, r.out);
    assert.deepEqual(r.required, { main: ['infra', ...NOW], develop: ['infra', ...NOW] });
    assert.match(r.out, /note +main: own check 'infra' stays required/);
});

test('an own check stays when another check in the ruleset changes', () => {
    const files = v2(own('infra'));
    const r = run(['app', '--apply'], { files: { main: files, develop: files }, required: { main: ['infra', 'web-ci / pipeline'], develop: ['infra', ...NOW] } });
    assert.deepEqual(r.required.main, ['infra', ...NOW]);
    assert.match(r.out, /note +main: check 'web-ci \/ pipeline' is no longer required: no job found that produces it/);
});

test('an own check moves from the classic protection to the ruleset before the classic one goes', () => {
    const r = run(['app', '--apply'], { files: { main: v2(own('infra')) }, classic: { main: ['infra', 'run-ci / pipeline'] } });
    assert.deepEqual(r.required, { main: ['infra', ...NOW] });
    assert.deepEqual(r.strict, ['main'], 'up to date only on the default branch of a repo without develop');
    assert.deepEqual(r.unprotected, ['main']);
    const at = (part: string): number => r.writes.findIndex(w => w.includes(part));
    assert.ok(at('POST') < at('DELETE'), 'the ruleset stands before the classic protection goes');
});

test('the classic protection stays on a branch whose workflows call nothing', () => {
    const r = run(['app', '--apply'], { files: { main: v2(), develop: { 'ci.yml': `on: pull_request\njobs:\n${own('build')}` } }, classic: { develop: ['build'] } });
    assert.deepEqual(Object.keys(r.required), ['main']);
    assert.deepEqual(r.unprotected, []);
    assert.deepEqual(r.strict, []);
});

for (const [what, text] of [['is not valid YAML', BROKEN], ['GitHub cuts off', null]] as const) {
    test(`a workflow file that ${what}: the checks of that branch stay as they are`, () => {
        const setup: Setup = {
            files: { main: v2(), develop: { ...v2(), 'infra.yml': text } },
            required: { main: NOW, develop: ['infra', ...NOW] },
            classic: { develop: ['infra'] },
        };
        const r = run(['app', '--apply'], setup);
        assert.equal(r.status, 0, r.out);
        assert.deepEqual(r.required, setup.required);
        assert.deepEqual(r.unprotected, []);
        assert.match(r.out, /todo +develop: cannot read infra\.yml/);
    });
}

test('a ruleset that cannot be read stops the run before any change', () => {
    const r = run(['app', '--apply'], { files: { main: v2(own('infra')) }, required: { main: ['infra', ...NOW] }, hiddenRulesets: true });
    assert.equal(r.status, 2);
    assert.deepEqual(r.writes, []);
    assert.match(r.out, /cannot read ruleset 'protect main \(checks, no bypass\)'/);
});

// --- --checks-from ------------------------------------------------------------

const OLD: Files = { 'ci.yml': ci('web-ci'), 'check-pr.yml': checkPr };
const BEFORE = ['run-check-pr / pipeline', 'web-ci / pipeline'];
const rename: Setup = { files: { main: OLD, develop: OLD, [MERGE]: v2() }, required: { main: BEFORE, develop: BEFORE }, pr: {} };

test('--checks-from: only the base branch of the PR gets the new names', () => {
    const r = run(['app', '--checks-from', '7', '--apply'], rename);
    assert.equal(r.status, 0, r.out);
    assert.deepEqual(r.required, { main: BEFORE, develop: NOW });
    assert.equal(r.writes.some(w => !w.includes('/rulesets')), false, 'only rulesets are touched');
    assert.match(r.out, /merge #7 right after this: other open PRs to develop/);

    const dry = run(['app', '--checks-from', '7'], rename);
    assert.deepEqual(dry.writes, []);
    assert.match(dry.out, /dry run/);
});

test('--checks-from: a job that is only on the base branch counts, GitHub runs the merge of the two', () => {
    const r = run(['app', '--checks-from', '7', '--apply'], {
        files: { main: OLD, develop: { ...OLD, 'infra.yml': `on: pull_request\njobs:\n${own('infra')}` }, 'feature/v2': v2(), [MERGE]: { ...v2(), 'infra.yml': `on: pull_request\njobs:\n${own('infra')}` } },
        required: { develop: ['infra', ...BEFORE] },
        pr: {},
    });
    assert.deepEqual(r.required.develop, ['infra', ...NOW]);
});

test('--checks-from: a renamed own check is for a person, with the jobs that may have taken over', () => {
    const r = run(['app', '--checks-from', '7', '--apply'], {
        files: { main: OLD, develop: v2(own('infra')), [MERGE]: v2(own('terraform')) },
        required: { develop: ['infra', ...NOW] },
        pr: {},
    });
    assert.deepEqual(r.required.develop, NOW);
    assert.match(r.out, /todo +develop: check 'infra' is no longer required: .*terraform/);
});

test('--checks-from: a PR it cannot use changes nothing', () => {
    const cases: [string, Setup][] = [
        ['closed', { ...rename, pr: { state: 'closed' } }],
        ['conflicts', { ...rename, pr: { mergeable: false } }],
        ['cannot read ci.yml', { ...rename, files: { ...rename.files, [MERGE]: { ...v2(), 'ci.yml': BROKEN } } }],
        ['no check-pr or CI caller', { ...rename, files: { ...rename.files, [MERGE]: { 'own.yml': `on: pull_request\njobs:\n${own('build')}` } } }],
    ];
    for (const [what, setup] of cases) {
        const r = run(['app', '--checks-from', '7', '--apply'], setup);
        assert.equal(r.status, 2, `${what}: ${r.out}`);
        assert.deepEqual(r.writes, [], what);
        assert.match(r.out, new RegExp(what));
        assert.doesNotMatch(r.out, /right after this/);
    }
});

// --- the repo secret CUSTOM_GITHUB_TOKEN: its value cannot be read back --------

const withToken = (workflow: string): string => `on: pull_request\njobs:\n    run-ci:\n        uses: ${W}/${workflow}\n        with:\n            use-custom-token: true\n        secrets: inherit\n`;
const removed = (o: Outcome): boolean => o.writes.some(w => w.startsWith('WRITE DELETE') && w.includes('/actions/secrets/CUSTOM_GITHUB_TOKEN'));

test('the repo token goes once the environments have it', () => {
    assert.equal(removed(run(['app', '--apply'], { files: { main: { 'ci.yml': withToken('ci.yml@v2') } }, tokenOn: ['integration'] })), true);
});

test('the repo token stays while a call is on v1: that job reads no environment', () => {
    const r = run(['app', '--apply'], { files: { main: { 'web-ci.yml': withToken('web-ci.yml@main') } }, tokenOn: ['integration'] });
    assert.equal(removed(r), false, r.out);
    assert.match(r.out, /note +the repo secret CUSTOM_GITHUB_TOKEN stays: .*v1/);
});

test('the repo token stays while only develop is still on v1', () => {
    const r = run(['app', '--apply'], { files: { main: { 'ci.yml': withToken('ci.yml@v2') }, develop: { 'web-ci.yml': withToken('web-ci.yml@main') } }, tokenOn: ['integration'] });
    assert.equal(removed(r), false, r.out);
});

test('the repo token stays when a workflow file cannot be read', () => {
    const r = run(['app', '--apply'], { files: { main: { 'ci.yml': withToken('ci.yml@v2'), 'other.yml': BROKEN } }, tokenOn: ['integration'] });
    assert.equal(removed(r), false, r.out);
});
