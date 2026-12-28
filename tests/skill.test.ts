// The skill in skills/pursuit-workflows/: does it still match this repo, and do
// its commands work? It reads inputs, examples and its own references from a
// fresh clone of v2 (`$WF` in its text), so what can go stale is a name: a path,
// a heading, a table row, a script, an option or an input. The two scripts in
// SKILL.md run here against a made-up project.
// Run: node --test tests/skill.test.ts
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { parse } from 'yaml';
import { setupArgs } from '../scripts/lib/setup-args.ts';
import { bash, root, tempDir, type Result } from './steps.ts';

const read = (path: string): string => readFileSync(join(root, path), 'utf8');

const SKILL = 'skills/pursuit-workflows';
const files = (): string[] => [`${SKILL}/SKILL.md`, ...readdirSync(join(root, SKILL, 'references')).map(f => `${SKILL}/references/${f}`)];
/** Every match of `pattern` in the skill, with the file it is in. */
const matches = (pattern: RegExp): { file: string; found: string }[] => files().flatMap(file => [...read(file).matchAll(pattern)].map(m => ({ file, found: m[1] ?? m[0] })));

test('SKILL.md has a name and a description', () => {
    const head = /^---\n([\s\S]*?)\n---\n/.exec(read(`${SKILL}/SKILL.md`))?.[1];
    assert.ok(head, 'frontmatter');
    const { name, description } = parse(head) as { name: string; description: string };
    assert.equal(name, 'pursuit-workflows');
    assert.ok(description.length >= 1 && description.length <= 1024, `${description.length} characters`);
});

test('SKILL.md names every reference, in the clone', () => {
    const linked = [...read(`${SKILL}/SKILL.md`).matchAll(/\$WF\/skills\/pursuit-workflows\/references\/([\w-]+\.md)/g)].map(m => m[1]);
    assert.deepEqual([...new Set(linked)].sort(), readdirSync(join(root, SKILL, 'references')).sort());
});

test('every $WF path exists', () => {
    const paths = matches(/\$WF\/([\w./*-]*[\w*])/g);
    assert.ok(paths.length > 0);
    for (const { file, found } of paths) assert.ok(existsSync(join(root, found)), `${file}: $WF/${found}`);
});

test('every #anchor in a $WF path exists', () => {
    const anchors = matches(/\$WF\/([\w./-]+\.md#[\w-]+)/g);
    assert.ok(anchors.length > 0);
    for (const { file, found } of anchors) {
        const [path, anchor] = found.split('#') as [string, string];
        const text = read(path);
        const headings = [...text.matchAll(/^#+ (.+)$/gm)].map(m => m[1]!.toLowerCase().replace(/[^\p{L}\p{N}\s-]/gu, '').trim().replace(/\s/g, '-'));
        assert.ok(text.includes(`id="${anchor}"`) || headings.includes(anchor), `${file}: ${found}`);
    }
});

test('every script exists', () => {
    const { scripts } = JSON.parse(read('package.json')) as { scripts: Record<string, string> };
    const used = matches(/\b((?:consumer|vault|pr):[a-z]+)\b/g);
    assert.ok(used.length > 0);
    for (const { file, found } of used) assert.ok(found in scripts, `${file}: pnpm ${found}`);
});

test('no copied workflow calls: the inputs are in $WF only', () => {
    assert.deepEqual(matches(/uses:\s*["']?Pursuit-Amsterdam\/workflows/g), []);
});

test('every kop "..." and rij "..." exists in the file named on the same line', () => {
    const headings: string[] = [];
    const rows: string[] = [];
    for (const file of files()) {
        for (const line of read(file).split('\n')) {
            const path = /\$WF\/([\w./-]+\.md)/.exec(line)?.[1];
            for (const [kind, quoted] of [...line.matchAll(/\b(kop|rij|rijen) ((?:"[^"]+"(?:, | en )?)+)/g)].map(m => [m[1]!, m[2]!] as const)) {
                assert.ok(path, `${file}: no $WF path on the line of ${quoted}`);
                for (const [, name] of quoted.matchAll(/"([^"]+)"/g)) {
                    (kind === 'kop' ? headings : rows).push(name!);
                    const found = read(path).split('\n').some(l => (kind === 'kop' ? /^#+ /.test(l) && l.includes(name!) : l.startsWith(`| ${name} |`)));
                    assert.ok(found, `${file}: ${kind} "${name}" in ${path}`);
                }
            }
        }
    }
    assert.ok(headings.length > 0 && rows.length > 0, 'the skill names both');
});

test('every option of consumer:setup exists', () => {
    const used = matches(/pnpm consumer:setup -- <repo> ([^`]+)`/g);
    assert.ok(used.length > 0);
    for (const { file, found } of used) {
        const argv = ['app', ...found.replace('<PR-nummer>', '12').split(' ')];
        assert.notEqual(typeof setupArgs(argv), 'string', `${file}: ${found}`);
    }
});

test('every input the skill names exists', () => {
    const named: Record<string, string[]> = {
        ci: ['checks', 'database', 'supabase-seed', 'onepassword-vault', 'onepassword-item', 'use-custom-token', 'working-directory'],
        'cd-gate': ['branch-targets'],
        'cd-vercel': ['codegen', 'health-path', 'use-custom-token'],
        'cd-swarm': ['stack-name', 'codegen'],
    };
    const text = files().map(read).join('\n');
    for (const [workflow, inputs] of Object.entries(named)) {
        const known = Object.keys((parse(read(`.github/workflows/${workflow}.yml`)) as { on: { workflow_call: { inputs: object } } }).on.workflow_call.inputs);
        for (const input of inputs) {
            assert.ok(text.includes(input), `the skill no longer names ${input}: drop it here`);
            assert.ok(known.includes(input), `${workflow}.yml has no input ${input}`);
        }
    }
});

// --- the scripts in SKILL.md, run in a project --------------------------------

/** The bash block under a heading of SKILL.md. */
function block(heading: string): string {
    const part = read(`${SKILL}/SKILL.md`).split(/^## /m).find(p => p.startsWith(heading));
    const code = /```bash\n([\s\S]*?)```/.exec(part ?? '')?.[1];
    assert.ok(code, `a bash block under ${heading}`);
    return code;
}

const git = (cwd: string, ...args: string[]): void => void execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.com', '-c', 'commit.gpgsign=false', ...args], { cwd, stdio: 'ignore' });

function write(dir: string, files: Record<string, string>): void {
    for (const [path, text] of Object.entries(files)) {
        mkdirSync(dirname(join(dir, path)), { recursive: true });
        writeFileSync(join(dir, path), text);
    }
}

const call = (workflow: string, ref: string, inputs = ''): string =>
    `on: pull_request\njobs:\n    run-ci:\n        uses: Pursuit-Amsterdam/workflows/.github/workflows/${workflow}.yml@${ref}\n${inputs}`;

/** A clone of a project with these files per branch; `later` arrives on the remote after the clone was made. */
function project(branches: Record<string, Record<string, string>>, later: Record<string, Record<string, string>> = {}): string {
    const dir = tempDir();
    const [remote, source, clone] = ['remote.git', 'source', 'clone'].map(d => join(dir, d)) as [string, string, string];
    git(dir, 'init', '-q', '--bare', '-b', 'main', remote);
    git(dir, 'init', '-q', '-b', 'main', source);
    git(source, 'remote', 'add', 'origin', remote);
    const push = (all: Record<string, Record<string, string>>): void => {
        for (const [branch, contents] of Object.entries(all)) {
            git(source, 'checkout', '-q', '-B', branch);
            write(source, contents);
            git(source, 'add', '-A');
            git(source, 'commit', '-q', '--allow-empty', '-m', branch);
            git(source, 'push', '-q', '-f', 'origin', branch);
        }
    };
    push(branches);
    git(dir, 'clone', '-q', remote, clone);
    push(later);
    return clone;
}

const state = (cwd: string): Result => bash(block('3. Bepaal de stand'), { bin: '/usr/bin', cwd });

test('state: a call on develop shows, with its branch and file', () => {
    const r = state(project({ main: { 'README.md': 'x' }, develop: { '.github/workflows/ci.yml': call('ci', 'v2') } }));
    assert.match(r.output, /^main: geen aanroep$/m);
    assert.match(r.output, /^origin\/develop:\.github\/workflows\/ci\.yml:\d+:.*ci\.yml@v2$/m);
});

test('state: a repo without develop says so, without a git error', () => {
    const r = state(project({ main: { '.github/workflows/ci.yml': call('web-ci', 'main') } }));
    assert.match(r.output, /web-ci\.yml@main/);
    assert.match(r.output, /^develop: bestaat niet$/m);
    assert.doesNotMatch(r.output, /fatal/);
});

test('state: from a subdirectory, and with what was pushed after the clone', () => {
    const clone = project({ main: { 'app/page.tsx': 'x' } }, { develop: { '.github/workflows/ci.yml': call('ci', 'v2') } });
    assert.match(state(join(clone, 'app')).output, /origin\/develop:.*ci\.yml@v2/);
});

/** The check of the calls, in a project with these files. */
function check(files: Record<string, string>): Result {
    const dir = tempDir();
    write(dir, files);
    return bash(block('4. Controleer je aanroepen'), { bin: '/usr/bin', cwd: dir, env: { WF: root } });
}
const GOOD = call('ci', 'v2', '        with:\n            checks: lint\n');

test('calls: a good one passes', () => {
    assert.deepEqual(check({ '.github/workflows/ci.yml': GOOD }), { code: 0, output: '' });
});

test('calls: an unknown input and a missing one are reported, in a .yaml file too', () => {
    const r = check({ '.github/workflows/ci.yaml': call('ci', 'v2', '        with:\n            run-lint: true\n') });
    assert.notEqual(r.code, 0);
    assert.match(r.output, /input "run-lint" is not defined/);
    assert.match(r.output, /input "checks" is required/);
});

test('calls: a workflow, an action and a runner of the project itself are no finding', () => {
    const own = 'on: workflow_call\njobs:\n    a:\n        runs-on: blacksmith-4vcpu-ubuntu-2404\n        steps:\n            - uses: ./.github/actions/own\n            - uses: Pursuit-Amsterdam/workflows/.github/actions/setup-node-pnpm@v2\n';
    const r = check({
        '.github/workflows/ci.yml': `${GOOD}    own:\n        uses: ./.github/workflows/own.yml\n`,
        '.github/workflows/own.yml': own,
        '.github/actions/own/action.yml': 'name: own\ndescription: own\nruns:\n    using: composite\n    steps:\n        - run: echo ok\n          shell: bash\n',
    });
    assert.deepEqual(r, { code: 0, output: '' });
});
