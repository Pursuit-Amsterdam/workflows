// The command line of setup-consumer, and which pull request --checks-from
// takes. Run: node --test scripts/lib/
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { pullRequestProblem, setupArgs, type PullRequest } from './setup-args.ts';

test('setupArgs: the repos, with and without --apply', () => {
    assert.deepEqual(setupArgs(['--', 'a', 'b', '--apply']), { repos: ['a', 'b'], apply: true, checksFrom: null });
    assert.deepEqual(setupArgs(['a']), { repos: ['a'], apply: false, checksFrom: null });
});

test('setupArgs: the number after --checks-from is not a repo', () => {
    assert.deepEqual(setupArgs(['a', '--checks-from', '12']), { repos: ['a'], apply: false, checksFrom: 12 });
    assert.deepEqual(setupArgs(['--checks-from', '12', 'a', '--apply']), { repos: ['a'], apply: true, checksFrom: 12 });
});

test('setupArgs: a wrong call says what is wrong', () => {
    assert.match(String(setupArgs([])), /^usage: /);
    assert.match(String(setupArgs(['a', 'b', '--checks-from', '12'])), /one repo/);
    assert.match(String(setupArgs(['a', '--checks-from', 'feature/x'])), /pull request number/);
    assert.match(String(setupArgs(['a', '--checks-from', '0'])), /pull request number/);
    assert.match(String(setupArgs(['a', '--checks-from'])), /pull request number/);
    assert.match(String(setupArgs(['a', '--aply'])), /unknown option --aply/);
});

const pr = (o: Partial<PullRequest>): PullRequest => ({ state: 'open', head: { ref: 'feature/x', repo: { full_name: 'Pursuit-Amsterdam/a' } }, base: { ref: 'develop' }, mergeable: true, ...o });

test('pullRequestProblem: an open PR from the repo itself to a protected branch is fine', () => {
    for (const ref of ['main', 'develop', 'acceptance']) assert.equal(pullRequestProblem('Pursuit-Amsterdam/a', 12, pr({ base: { ref } }), 'main'), null);
});

test('pullRequestProblem: not found, closed, from a fork, or stacked on a feature branch', () => {
    const problem = (p: PullRequest | null): string => String(pullRequestProblem('Pursuit-Amsterdam/a', 12, p, 'main'));
    assert.match(problem(null), /no pull request #12/);
    assert.match(problem(pr({ state: 'closed' })), /#12 is closed/);
    assert.match(problem(pr({ head: { ref: 'x', repo: { full_name: 'someone/a' } } })), /fork/);
    assert.match(problem(pr({ head: { ref: 'x', repo: null } })), /fork/);
    assert.match(problem(pr({ base: { ref: 'feature/y' } })), /goes to feature\/y, which has no rulesets/);
});

test('pullRequestProblem: without a merge of the PR and its base there are no check names', () => {
    assert.match(String(pullRequestProblem('Pursuit-Amsterdam/a', 12, pr({ mergeable: false }), 'main')), /#12 has conflicts with develop/);
    assert.match(String(pullRequestProblem('Pursuit-Amsterdam/a', 12, pr({ mergeable: null }), 'main')), /again in a few seconds/);
});
