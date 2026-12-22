// The build and attach steps of release-assets.yml against a fake `pnpm` and
// `gh` on PATH: refuse a run outside a published release before the script
// runs, run the script with the tag in VERSION, attach every file the patterns
// match with --clobber, and refuse a pattern that matches nothing before
// anything is uploaded.
import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { bash, fakes, lines, script, steps, tempDir } from './steps.ts';

const workflow = steps('.github/workflows/release-assets.yml', 'assets');
const bin = fakes('release-assets');

/** Runs one step in a fresh work directory holding `files`, with the logs and outputs in their own files. */
function run(id: 'build' | 'attach', env: Record<string, string>, files: string[] = []) {
    const dir = tempDir();
    const work = join(dir, 'work');
    const [ghLog, pnpmLog, summary] = ['gh.log', 'pnpm.log', 'summary'].map((f) => join(dir, f));
    mkdirSync(work, { recursive: true });
    for (const f of files) {
        mkdirSync(join(work, f, '..'), { recursive: true });
        writeFileSync(join(work, f), 'x');
    }
    for (const f of [ghLog, pnpmLog, summary]) writeFileSync(f, '');
    const r = bash(script(workflow, id), {
        bin,
        cwd: work,
        env: {
            GH_LOG: ghLog,
            PNPM_LOG: pnpmLog,
            GITHUB_STEP_SUMMARY: summary,
            EVENT: 'release',
            TAG: 'v2026-12-21',
            SCRIPT: 'docs:pdf',
            ...env,
        },
    });
    return {
        ...r,
        gh: lines(ghLog).join('\n'),
        pnpm: lines(pnpmLog).join('\n'),
        summary: lines(summary).join('\n'),
    };
}

test('build: runs the script with the tag in VERSION', () => {
    const r = run('build', {});
    assert.equal(r.code, 0, r.output);
    assert.equal(r.pnpm.trim(), 'pnpm run docs:pdf VERSION=v2026-12-21');
});

test('build: not a release: refused, and the script does not run', () => {
    const r = run('build', { EVENT: 'workflow_dispatch', TAG: '' });
    assert.notEqual(r.code, 0);
    assert.match(r.output, /published release/);
    assert.match(r.output, /workflow_dispatch/);
    assert.equal(r.pnpm.trim(), '', 'pnpm not called');
});

test('build: a release event without a tag: refused', () => {
    const r = run('build', { TAG: '' });
    assert.notEqual(r.code, 0);
    assert.equal(r.pnpm.trim(), '', 'pnpm not called');
});

test('build: empty script: refused', () => {
    const r = run('build', { SCRIPT: '' });
    assert.notEqual(r.code, 0);
    assert.match(r.output, /script is empty/);
    assert.equal(r.pnpm.trim(), '', 'pnpm not called');
});

test('build: a failing script fails the step', () => {
    const r = run('build', { FAKE_PNPM_FAIL: '1' });
    assert.notEqual(r.code, 0);
});

test('attach: every file the patterns match, to the tag, with --clobber', () => {
    const r = run('attach', { FILES: 'dist/*.pdf notes.txt' }, ['dist/a.pdf', 'dist/b.pdf', 'dist/c.txt', 'notes.txt']);
    assert.equal(r.code, 0, r.output);
    assert.equal(r.gh.trim(), 'gh release upload v2026-12-21 dist/a.pdf dist/b.pdf notes.txt --clobber');
    for (const f of ['dist/a.pdf', 'dist/b.pdf', 'notes.txt']) assert.ok(r.summary.includes(f), f);
    assert.ok(!r.summary.includes('c.txt'), 'only what the patterns match');
});

test('attach: patterns over several lines, with extra spaces', () => {
    const r = run('attach', { FILES: '  dist/*.pdf\n\n  notes.txt  ' }, ['dist/a.pdf', 'notes.txt']);
    assert.equal(r.code, 0, r.output);
    assert.equal(r.gh.trim(), 'gh release upload v2026-12-21 dist/a.pdf notes.txt --clobber');
});

test('attach: a glob that matches nothing: refused, nothing uploaded', () => {
    const r = run('attach', { FILES: 'dist/*.pdf dist/*.zip' }, ['dist/a.pdf']);
    assert.notEqual(r.code, 0);
    assert.match(r.output, /'dist\/\*\.zip' matches no file after 'pnpm run docs:pdf'/);
    assert.equal(r.gh.trim(), '', 'nothing uploaded');
});

test('attach: a plain path that does not exist: refused', () => {
    const r = run('attach', { FILES: 'dist/missing.pdf' });
    assert.notEqual(r.code, 0);
    assert.match(r.output, /dist\/missing\.pdf/);
    assert.equal(r.gh.trim(), '', 'nothing uploaded');
});

test('attach: a directory is not a file', () => {
    const r = run('attach', { FILES: 'dist' }, ['dist/a.pdf']);
    assert.notEqual(r.code, 0);
    assert.equal(r.gh.trim(), '', 'nothing uploaded');
});

test('attach: empty files: refused', () => {
    const r = run('attach', { FILES: ' \n ' });
    assert.notEqual(r.code, 0);
    assert.match(r.output, /files is empty/);
    assert.equal(r.gh.trim(), '', 'nothing uploaded');
});
