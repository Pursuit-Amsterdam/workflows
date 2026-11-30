// The push step of cd-swarm against a fake `docker` and `sleep` on PATH: which
// errors are retried (a registry fault: unknown blob, 5xx, timeout, rate
// limiting) and which fail at once (auth, anything else), how often, with what
// backoff, and that a retry that succeeds leaves a warning.
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { test } from 'node:test';
import { bash, fakes, lines, script, steps, tempDir } from './steps.ts';

const workflow = steps('.github/workflows/cd-swarm.yml', 'build');
const bin = fakes('cd-swarm');

/** Runs the push step; FAKE_PUSH is the outcome of each docker push, separated by `|`. */
function push(outcomes: string) {
    const dir = tempDir();
    const [docker, sleep] = ['docker.log', 'sleep.log'].map((f) => join(dir, f));
    const r = bash(script(workflow, 'push'), {
        bin,
        env: {
            DOCKER_LOG: docker,
            SLEEP_LOG: sleep,
            FAKE_PUSH: outcomes,
            IMAGE: 'ghcr.io/pursuit-amsterdam/web',
            VERSION: 'v1.2.3',
            SHA_TAG: 'sha-0123456789ab',
            ATTEMPTS: '3',
            BACKOFF: '15',
        },
    });
    const pushes = lines(docker).filter(Boolean);
    return { ...r, pushes, sleeps: lines(sleep).filter(Boolean) };
}

const unknownBlob = 'unknown blob';
const badGateway = 'received unexpected HTTP status: 502 Bad Gateway';

test('both tags are pushed once when the registry is fine', () => {
    const r = push('ok');
    assert.equal(r.code, 0, r.output);
    assert.deepEqual(r.pushes, ['push ghcr.io/pursuit-amsterdam/web:v1.2.3', 'push ghcr.io/pursuit-amsterdam/web:sha-0123456789ab']);
    assert.deepEqual(r.sleeps, []);
    assert.doesNotMatch(r.output, /::warning::/);
});

test('an unknown blob is retried; a retry that succeeds passes with a warning', () => {
    const r = push(`${unknownBlob}|ok`);
    assert.equal(r.code, 0, r.output);
    assert.equal(r.pushes.length, 3, 'version twice, sha once');
    assert.deepEqual(r.sleeps, ['15']);
    assert.match(r.output, /unknown blob/, 'the error of the failed attempt is logged');
    assert.match(r.output, /Attempt 1 of 3 to push ghcr\.io\/pursuit-amsterdam\/web:v1\.2\.3 failed/);
    assert.match(r.output, /::warning::docker push ghcr\.io\/pursuit-amsterdam\/web:v1\.2\.3 succeeded on attempt 2 of 3/);
});

test('three registry errors in a row fail after three attempts, with a growing backoff', () => {
    const r = push(badGateway);
    assert.notEqual(r.code, 0);
    assert.equal(r.pushes.length, 3, 'no fourth attempt, and the sha tag is never pushed');
    assert.deepEqual(r.sleeps, ['15', '30'], 'no sleep after the last attempt');
    assert.match(r.output, /::error::docker push .* failed 3 times/);
});

for (const [name, error] of [
    ['a 5xx', badGateway],
    ['a 503 without a reason', 'received unexpected HTTP status: 503'],
    ['a 500', 'error parsing HTTP 500 response body'],
    ['a blob upload error', 'blob upload unknown'],
    ['a TLS handshake timeout', 'net/http: TLS handshake timeout'],
    ['an i/o timeout', 'dial tcp 140.82.112.33:443: i/o timeout'],
    ['a deadline', 'context deadline exceeded'],
    ['a connection reset', 'read: connection reset by peer'],
    ['an unexpected EOF', 'unexpected EOF'],
    ['rate limiting', 'toomanyrequests: retry-after: 1s'],
]) {
    test(`retried: ${name}`, () => {
        const r = push(`${error}|ok`);
        assert.equal(r.code, 0, r.output);
        assert.equal(r.pushes.length, 3, r.output);
    });
}

for (const [name, error] of [
    ['401 unauthorized', 'unauthorized: unauthenticated: User cannot be authenticated with the token provided.'],
    ['denied', 'denied: permission_denied: write_package'],
    ['403', 'received unexpected HTTP status: 403 Forbidden'],
    ['an auth error that also mentions a timeout', 'unauthorized: authentication required (timeout while refreshing token)'],
    ['no such image', 'An image does not exist locally with the tag: ghcr.io/pursuit-amsterdam/web'],
    ['an unknown error', 'something nobody has seen before'],
]) {
    test(`not retried: ${name}`, () => {
        const r = push(`${error}|ok`);
        assert.notEqual(r.code, 0, r.output);
        assert.equal(r.pushes.length, 1, 'one attempt only');
        assert.deepEqual(r.sleeps, []);
        assert.match(r.output, /::error::docker push/);
        assert.doesNotMatch(r.output, /::warning::/);
    });
}

test('the push runs after the smoke test, on the image the build loaded', () => {
    const order = workflow.map((s) => s.id || s.name || '');
    assert.ok(order.indexOf('Smoke test before push') < order.indexOf('push'));
    assert.ok(order.indexOf('Build (load, do not push yet)') < order.indexOf('push'));
});
