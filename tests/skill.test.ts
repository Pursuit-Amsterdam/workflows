// The skill in skills/pursuit-workflows/: does it still match this repo? It reads
// inputs, examples and its own references from a fresh clone of v2 (`$WF` in its
// text), so what can go stale is a path or a script name.
// Run: node --test tests/skill.test.ts
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { parse } from 'yaml';

const root = join(import.meta.dirname, '..');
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
    for (const { file, found } of matches(/\$WF\/([\w./-]+\.md#[\w-]+)/g)) {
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
    assert.deepEqual(matches(/uses: Pursuit-Amsterdam\/workflows/g), []);
});
