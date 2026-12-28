// Which jobs and deploy files a consumer keeps itself, and which required
// checks those jobs produce. Run: node --test scripts/lib/
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { optionalJobs, ownFiles, ownJobs, producesCheck, requiredChecks, type OwnJob } from './inventory.ts';
import { parseWorkflow } from './workflow.ts';

const W = 'Pursuit-Amsterdam/workflows/.github/workflows';

const job = (o: Partial<OwnJob>): OwnJob => ({ file: 'ci.yml', id: 'x', name: 'x', matrix: false, calls: null, triggers: ['pull_request'], steps: [], ...o });

test('ownJobs: a job with steps is own, a call to this repo is not', () => {
    const ci = parseWorkflow(
        'ci.yml',
        `on:
    push:
    pull_request:
jobs:
    run-ci:
        uses: ${W}/ci.yml@v2
    infra:
        steps:
            - uses: actions/checkout@v5
            - name: Format
              run: terraform fmt -check
            - run: |
                  terraform validate
                  scripts/check.sh
`,
    );
    assert.deepEqual(ownJobs([ci]), [
        { file: 'ci.yml', id: 'infra', name: 'infra', matrix: false, calls: null, triggers: ['push', 'pull_request'], steps: ['actions/checkout@v5', 'Format', 'terraform validate'] },
    ]);
});

test('ownJobs: a v1 call is a call to this repo too', () => {
    assert.deepEqual(ownJobs([parseWorkflow('ci.yml', `on: push\njobs:\n    ci:\n        uses: ${W}/web-ci.yml@main\n`)]), []);
});

test('ownJobs: a call to a local or a third-party workflow is own', () => {
    const wf = parseWorkflow('docs.yml', 'on: push\njobs:\n    docs:\n        uses: ./.github/workflows/build-docs.yml\n    scan:\n        uses: other/repo/.github/workflows/scan.yml@v1\n');
    assert.deepEqual(ownJobs([wf]).map(j => [j.id, j.calls, j.steps]), [
        ['docs', './.github/workflows/build-docs.yml', []],
        ['scan', 'other/repo/.github/workflows/scan.yml@v1', []],
    ]);
});

test('ownJobs: the name of the job, and whether it has a matrix', () => {
    const wf = parseWorkflow('ci.yml', 'on: push\njobs:\n    compat:\n        name: TypeScript\n        strategy:\n            matrix:\n                typescript: [5.9, 6.0]\n        steps:\n            - run: pnpm test\n');
    assert.deepEqual(ownJobs([wf]).map(j => [j.id, j.name, j.matrix]), [['compat', 'TypeScript', true]]);
});

test('ownJobs: a long step is cut at 60 characters', () => {
    const wf = parseWorkflow('ci.yml', `on: push\njobs:\n    a:\n        steps:\n            - run: ${'x'.repeat(80)}\n`);
    assert.equal(ownJobs([wf])[0]?.steps[0]?.length, 60);
});

test('producesCheck: the job name, and nothing that only starts with it', () => {
    assert.equal(producesCheck(job({ name: 'infra' }), 'infra'), true);
    assert.equal(producesCheck(job({ name: 'infra' }), 'infra / pipeline'), false);
    assert.equal(producesCheck(job({ name: 'a.c' }), 'abc'), false);
});

test('producesCheck: a matrix adds its values in brackets', () => {
    assert.equal(producesCheck(job({ name: 'compat', matrix: true }), 'compat (5.9)'), true);
    assert.equal(producesCheck(job({ name: 'compat', matrix: true }), 'compatible'), false);
    assert.equal(producesCheck(job({ name: 'compat' }), 'compat (5.9)'), false);
});

test('producesCheck: an expression in the name stands for any text', () => {
    assert.equal(producesCheck(job({ name: 'Test ${{ matrix.node }}', matrix: true }), 'Test 26'), true);
    assert.equal(producesCheck(job({ name: 'Test ${{ matrix.node }}', matrix: true }), 'Lint 26'), false);
});

test('producesCheck: a name that is only an expression matches nothing, or it would keep every old check required', () => {
    for (const name of ['${{ matrix.name }}', '${{ matrix.os }}-${{ matrix.node }}', '${{ matrix.app }} / ${{ matrix.task }}'])
        assert.equal(producesCheck(job({ name, matrix: true }), 'web-ci / pipeline'), false, name);
});

test('producesCheck: a called workflow adds the name of its own job', () => {
    const docs = job({ name: 'docs', calls: './.github/workflows/docs.yml' });
    assert.equal(producesCheck(docs, 'docs / build'), true);
    assert.equal(producesCheck(docs, 'docs'), false);
});

test('ownFiles: deploy files, with the infra and backup folders as one line each', () => {
    assert.deepEqual(
        ownFiles([
            'infra/main.tf',
            'infra/dev/vm.tf',
            'backup/backup.sh',
            '.github/actions/seed/action.yml',
            'Makefile',
            'scripts/map-smoke.sh',
            'apps/web/scripts/deploy.ts',
            'scripts/azure/provision.sh',
        ]),
        ['.github/actions/seed', 'Makefile', 'apps/web/scripts/deploy.ts', 'backup/', 'infra/', 'scripts/azure/provision.sh', 'scripts/map-smoke.sh'],
    );
});

test('ownFiles: not app code, other scripts or node_modules', () => {
    assert.deepEqual(ownFiles(['src/components/backup/List.tsx', 'scripts/format-dates.ts', 'node_modules/x/scripts/release.js', 'apps/api/infra/x.ts', 'scripts/deploy.md', 'packages/scripts/src/migrate-v1.ts']), []);
});

const PRODUCED = ['run-check-pr / pipeline', 'run-ci / pipeline'];

test('requiredChecks: an own check that is required stays, a name no job produces goes', () => {
    assert.deepEqual(requiredChecks(PRODUCED, [...PRODUCED, 'infra', 'web-ci / pipeline'], [job({ name: 'infra' })]), {
        required: ['infra', ...PRODUCED],
        kept: ['infra'],
        dropped: ['web-ci / pipeline'],
    });
});

test('requiredChecks: a job that never runs for a PR does not keep a check of that name', () => {
    const kept = (triggers: string[]) => requiredChecks(PRODUCED, ['build'], [job({ name: 'build', triggers })]).kept;
    assert.deepEqual(kept(['workflow_run', 'release', 'workflow_dispatch']), []);
    assert.deepEqual(kept(['workflow_call']), []);
    assert.deepEqual(kept(['push']), ['build'], 'a push run reports on the head commit of the PR too');
});

test('optionalJobs: the own jobs that run for a PR and are not required', () => {
    const own = [job({ name: 'infra' }), job({ name: 'compat', matrix: true }), job({ name: 'deploy', triggers: ['release'] }), job({ name: 'lint' })];
    assert.deepEqual(optionalJobs(own, ['compat (5.9)', ...PRODUCED]), ['infra', 'lint']);
});

test('requiredChecks: an own job nobody made required is not added', () => {
    assert.deepEqual(requiredChecks(PRODUCED, [], [job({ name: 'infra' })]), { required: PRODUCED, kept: [], dropped: [] });
});

test('requiredChecks: a check that is required twice (ruleset and classic protection) counts once', () => {
    assert.deepEqual(requiredChecks(PRODUCED, ['infra', 'infra', 'old', 'old'], [job({ name: 'infra' })]), { required: ['infra', ...PRODUCED], kept: ['infra'], dropped: ['old'] });
});
