// When the scripts try a GitHub call again: a GET that failed on GitHub's side
// (5xx) or on the network. Run: node --test scripts/lib/
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { rateLimited, retrying, transient } from './retry.ts';

const httpError = (status: number) => Object.assign(new Error(`HTTP ${status}`), { status });
const noWait = async (): Promise<void> => {};

test('transient: 5xx and network errors, not 4xx', () => {
    for (const s of [500, 502, 503, 504]) assert.equal(transient(httpError(s)), true, String(s));
    for (const s of [400, 401, 403, 404, 422]) assert.equal(transient(httpError(s)), false, String(s));
    assert.equal(transient(new Error('fetch failed')), true, 'no status: the request never got an answer');
});

test('transient: a GraphQL error with a type is an answer, one without is a failure of GitHub', () => {
    const graphql = (...errors: object[]) => Object.assign(new Error('Request failed'), { errors });
    assert.equal(transient(graphql({ type: 'FORBIDDEN', message: 'Resource not accessible' })), false);
    assert.equal(transient(graphql({ message: 'Something went wrong while executing your query' })), true);
});

test('rateLimited: a 403 or 429 because of too many calls, not a 403 because of rights', () => {
    const refused = (status: number, message: string, headers: Record<string, string> = {}) => Object.assign(new Error(message), { status, response: { headers } });
    assert.equal(rateLimited(refused(403, 'API rate limit exceeded for user ID 1.', { 'x-ratelimit-remaining': '0' })), true, 'primary limit');
    assert.equal(rateLimited(refused(403, 'You have exceeded a secondary rate limit.', { 'x-ratelimit-remaining': '4000' })), true, 'secondary limit');
    assert.equal(rateLimited(refused(403, 'Forbidden', { 'retry-after': '60' })), true, 'GitHub says when to come back');
    assert.equal(rateLimited(refused(429, 'Too Many Requests')), true);
    assert.equal(rateLimited(refused(403, 'Resource not accessible by integration', { 'x-ratelimit-remaining': '4000' })), false, 'no rights');
    assert.equal(rateLimited(refused(403, 'Must have admin rights to Repository.', { 'x-ratelimit-remaining': '0' })), false, 'the last call of the hour was a real answer');
    assert.equal(rateLimited(refused(404, 'Not Found', { 'x-ratelimit-remaining': '0' })), false);
    assert.equal(rateLimited(new Error('fetch failed')), false);
});

test('retrying: a transient failure is tried again, and the answer comes back', async () => {
    let calls = 0;
    const r = await retrying(async () => {
        calls++;
        if (calls < 3) throw httpError(502);
        return 'ok';
    }, { attempts: 3, wait: noWait });
    assert.equal(r, 'ok');
    assert.equal(calls, 3);
});

test('retrying: after the last attempt the error is thrown', async () => {
    let calls = 0;
    await assert.rejects(retrying(async () => { calls++; throw httpError(502); }, { attempts: 3, wait: noWait }), /HTTP 502/);
    assert.equal(calls, 3);
});

test('retrying: a 404 is an answer, thrown at once', async () => {
    let calls = 0;
    await assert.rejects(retrying(async () => { calls++; throw httpError(404); }, { attempts: 3, wait: noWait }), /HTTP 404/);
    assert.equal(calls, 1);
});

test('retrying: waits longer each time', async () => {
    const waits: number[] = [];
    await assert.rejects(retrying(async () => { throw httpError(503); }, { attempts: 3, wait: async (ms) => { waits.push(ms); } }));
    assert.deepEqual(waits, [1000, 2000]);
});
