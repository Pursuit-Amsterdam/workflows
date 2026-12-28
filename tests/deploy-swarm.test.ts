// The pre-deploy step of the deploy-swarm action against a fake `ssh` that
// runs the script the way the manager would: `bash -s` on stdin, in a clean
// environment. The contract: a non-zero exit stops the step with that code, the
// script gets ENVIRONMENT, STACK_NAME and VERSION and nothing else from the
// job, a value is data and never code, and the step runs before the migrations
// and the stack deploy.
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { bash, fakes, lines, script, steps, tempDir } from './steps.ts';

const action = steps('.github/actions/deploy-swarm/action.yml');
const bin = fakes('deploy-swarm');
const home = tempDir();

function preDeploy(remote: string, env: Record<string, string> = {}) {
    const ssh = join(tempDir(), 'ssh.log');
    const r = bash(script(action, 'pre-deploy'), {
        bin,
        env: {
            SSH_LOG: ssh,
            FAKE_HOME: home,
            SSH_USER: 'deploy',
            ENVIRONMENT: 'staging',
            STACK_NAME: 'gp-map-staging',
            VERSION: 'v1.2.3',
            PRE_DEPLOY: remote,
            OP_SERVICE_ACCOUNT_TOKEN: 'secret-token',
            ...env,
        },
    });
    return { ...r, ssh: lines(ssh).join('\n') };
}

test('a failing check stops the step with its own exit code', () => {
    const r = preDeploy('echo checking; exit 3');
    assert.equal(r.code, 3);
    assert.match(r.output, /checking/, "the script's output is shown");
});

test('a passing script passes', () => {
    assert.equal(preDeploy('test -n "$ENVIRONMENT"').code, 0);
});

test('ENVIRONMENT, STACK_NAME and VERSION arrive; secrets do not', () => {
    const r = preDeploy(
        'echo "env=$ENVIRONMENT stack=$STACK_NAME version=$VERSION token=${OP_SERVICE_ACCOUNT_TOKEN:-none}"',
    );
    assert.ok(r.output.split('\n').includes('env=staging stack=gp-map-staging version=v1.2.3 token=none'), r.output);
});

test('an unset variable fails the script (set -u)', () => {
    assert.notEqual(preDeploy('echo "$UNSET_VARIABLE"').code, 0);
});

test('a value is data, never code', () => {
    const pwned = join(tempDir(), 'pwned');
    const r = preDeploy('echo "version=$VERSION"', { VERSION: `v1; touch ${pwned}` });
    assert.ok(!existsSync(pwned), 'a hostile VERSION executes nothing');
    assert.ok(r.output.includes(`version=v1; touch ${pwned}`), 'the value arrives literally');
});

test('ssh runs in batch mode, as deploy@swarm-manager', () => {
    const r = preDeploy('true');
    assert.match(r.ssh, /BatchMode=yes/);
    assert.match(r.ssh, /deploy@swarm-manager/);
});

test('pre-deploy runs after the GHCR login, before the migrations and the deploy', () => {
    const order = action.map((s) => s.id || s.name || '');
    const at = (name: string) => order.indexOf(name);
    assert.ok(at('pre-deploy') >= 0, 'pre-deploy exists');
    assert.ok(at('Log in to GHCR') < at('pre-deploy'), 'after the GHCR login');
    assert.ok(at('pre-deploy') < at('Run migrations'), 'before the migrations');
    assert.ok(at('pre-deploy') < at('deploy'), 'before the deploy');
});

// The Deploy stack step against a fake `docker` that plays the services'
// update statuses, one frame per round (see tests/fakes/deploy-swarm/docker).
// The contract: the step waits until every service runs and has finished the
// update this deploy started, and a service that Swarm rolls back or pauses
// fails it, also when its replicas all run again on the old image.
function deploy(frames: string[][], env: Record<string, string> = {}) {
    const dir = tempDir();
    const docker = join(dir, 'docker.log');
    const sleep = join(dir, 'sleep.log');
    const r = bash(script(action, 'deploy'), {
        bin,
        env: {
            DOCKER_LOG: docker,
            SLEEP_LOG: sleep,
            DOCKER_HOST: 'ssh://deploy@swarm-manager',
            STACK_FILE: 'docker-stack.base.yml docker-stack.staging.yml',
            STACK_NAME: 'app-staging',
            CONVERGE_TIMEOUT: '180',
            FAKE_STATUS: frames.map((f) => f.join(',')).join(';'),
            ...env,
        },
    });
    return { ...r, docker: lines(docker).join('\n'), rounds: lines(sleep).filter(Boolean).length };
}

const t0 = '2026-12-22 16:30:50 +0000 UTC';
const t1 = '2026-12-23 11:31:40 +0000 UTC';
const done = (name: string, at = t0) => `${name}|completed|${at}|update completed`;

test('a service that Swarm rolls back fails the deploy, though all its replicas run', () => {
    const rolledBack = 'app-staging_web|rollback_completed|' + t1 + '|rollback completed';
    const r = deploy([
        [done('app-staging_web'), done('app-staging_api')],
        ['app-staging_web|updating|' + t1 + '|update in progress', done('app-staging_api', t1)],
        [rolledBack, done('app-staging_api', t1)],
    ]);
    assert.equal(r.code, 1, r.output);
    assert.match(r.output, /app-staging_web: rollback_completed: rollback completed/);
    assert.doesNotMatch(r.output, /All services converged/);
    assert.match(r.docker, /service ps app-staging_web --no-trunc/, "the rolled-back service's tasks are shown");
    assert.doesNotMatch(r.docker, /service ps app-staging_api/, 'an updated service is not');
});

test('a rollback that has only started fails at once', () => {
    const r = deploy([[done('app-staging_web')], ['app-staging_web|rollback_started|' + t1 + '|update rolled back due to failure']]);
    assert.equal(r.code, 1, r.output);
    assert.match(r.output, /app-staging_web: rollback_started: update rolled back due to failure/);
});

test('a paused update fails the deploy', () => {
    const r = deploy([[done('app-staging_web')], ['app-staging_web|paused|' + t1 + '|update paused due to failure']]);
    assert.equal(r.code, 1, r.output);
    assert.match(r.output, /app-staging_web: paused/);
});

test('the deploy waits until each update is done', () => {
    const updating = 'app-staging_web|updating|' + t1 + '|update in progress';
    const r = deploy([[done('app-staging_web')], [updating], [updating], [done('app-staging_web', t1)]]);
    assert.equal(r.code, 0, r.output);
    assert.match(r.output, /All services converged/);
    assert.equal(r.rounds, 2, 'two rounds wait for the update');
});

test('a rollback left by an earlier deploy does not fail this one', () => {
    const earlier = 'app-staging_web|rollback_completed|' + t0 + '|rollback completed';
    const r = deploy([[earlier, done('app-staging_api')]]);
    assert.equal(r.code, 0, r.output);
    assert.match(r.output, /All services converged/);
});

test('a first deploy converges: no services before, none updated after', () => {
    const r = deploy([[], ['app-staging_web|', 'app-staging_api|']]);
    assert.equal(r.code, 0, r.output);
    assert.doesNotMatch(r.docker, /service inspect\s*--format/, 'no inspect without services');
});

test('replicas that never run out time out, as before', () => {
    const r = deploy([[done('app-staging_web')]], { FAKE_REPLICAS: '0/1', CONVERGE_TIMEOUT: '0' });
    assert.equal(r.code, 1, r.output);
    assert.match(r.output, /Timed out waiting for services to converge/);
});

test('the deploy reads the update status of every service of the stack', () => {
    const r = deploy([[done('app-staging_web')]]);
    assert.match(r.docker, /stack services -q app-staging/);
    assert.match(r.docker, /service inspect app-staging_web --format \{\{\.Spec\.Name\}\}\|\{\{with \.UpdateStatus\}\}/);
    const order = r.docker.split('\n');
    const first = (re: RegExp) => order.findIndex((l) => re.test(l));
    assert.ok(first(/^service inspect/) < first(/^stack deploy/), 'the statuses are read before the deploy');
});
