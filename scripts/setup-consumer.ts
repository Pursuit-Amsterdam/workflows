// Apply the v2 standard (docs/v2/naslag/standaardinrichting.md) to consumer
// repos: environments with their branch rules, two rulesets per protected
// branch, the release-tag ruleset, and then the classic branch protection goes.
// What a repo gets depends on what its workflows call, as in the audit.
//
//   pnpm consumer:setup -- tellr-website            # dry run: what would change
//   pnpm consumer:setup -- tellr-website --apply    # make those changes
//   pnpm consumer:setup -- tellr-website --checks-from 12 [--apply]
//
// The required checks are what the calls to this repo produce, plus every own
// check that is required already. This script never makes an own check required.
// --checks-from is for a PR that renames a check of such a call: GitHub waits for
// the old name, so its base branch must require the new name just before the
// merge. It takes the names from the merge of the PR and its base, which is what
// GitHub runs, and touches only the protection of that base branch. An own check
// that the PR renames is a todo: a person decides what replaces it.
//
// One line per item: <repo>  <kind>  <what>. Kinds: create, update, remove
// (changes), todo (for an admin: values this script cannot know) and note
// (left alone, have a look). A second run makes no changes. It sets no
// values: GitHub refuses an empty variable, so missing variables and secrets
// are todos. It does remove an old repo-level CUSTOM_GITHUB_TOKEN, once every
// environment that needs the token has it. Every repo gets the same review
// ruleset (lib/protection.ts): one review from anyone with write, admins may
// skip it on a PR. Dependabot alerts go on (security updates stay off: Task 33).
// A CODEOWNERS file is a todo: it asks its owners for a review
// on every PR, and removing it takes a PR. Workflow files are for the skill /pursuit-workflows.
// Needs a token with repo admin: the local `gh` login, or GH_TOKEN.
import { loadConsumer, producedChecks, readCodeowners, usesOnePassword, type Consumer } from './lib/consumer.ts';
import { ORG, get, list, octokit, readFile } from './lib/github.ts';
import { optionalJobs, ownJobs, requiredChecks } from './lib/inventory.ts';
import { codeownersFinding, covers, describe, normalize, reviewRuleset, tagRuleset, type Desired, type Ruleset } from './lib/protection.ts';
import { pullRequestProblem, setupArgs, type PullRequest } from './lib/setup-args.ts';
import { dependabotNeedsToken, needsRepoToken, tokenEnvironments } from './lib/token.ts';

const ACTIONS_APP_ID = 15368; // GitHub Actions; required checks are pinned to it

function stop(message: string): never {
    console.error(message);
    process.exit(2);
}
const args = setupArgs(process.argv.slice(2));
if (typeof args === 'string') stop(args);
const { repos, apply, checksFrom } = args;

interface Item {
    repo: string;
    kind: 'create' | 'update' | 'remove' | 'todo' | 'note';
    message: string;
    run?: () => Promise<void>;
}
const items: Item[] = [];
function add(item: Item): void {
    items.push(item);
    console.log(`${item.repo.padEnd(34)} ${item.kind.padEnd(7)} ${item.message}`);
}

async function send(method: string, route: string, params: Record<string, unknown>): Promise<void> {
    await octokit.request(`${method} ${route}`, params);
}

// --- rulesets ---------------------------------------------------------------

function checksRuleset(branch: string, checks: string[], strict: boolean): Desired {
    return {
        name: `protect ${branch} (checks, no bypass)`,
        target: 'branch',
        enforcement: 'active',
        bypass_actors: [],
        conditions: { ref_name: { include: [`refs/heads/${branch}`], exclude: [] } },
        rules: [
            {
                type: 'required_status_checks',
                parameters: {
                    do_not_enforce_on_create: false,
                    strict_required_status_checks_policy: strict,
                    required_status_checks: checks.map(context => ({ context, integration_id: ACTIONS_APP_ID })),
                },
            },
        ],
    };
}

/** A ruleset from the list, with its rules. One that cannot be read ends the run: what it requires now would be lost. */
async function readRuleset(repo: string, { id, name }: Ruleset): Promise<Ruleset> {
    return (await get<Ruleset>('/repos/{owner}/{repo}/rulesets/{ruleset_id}', { owner: ORG, repo, ruleset_id: id })) ?? stop(`${repo}: cannot read ruleset '${name}'; nothing changed`);
}

async function upsertRuleset(repo: string, existing: Ruleset[], want: Desired): Promise<void> {
    const p = { owner: ORG, repo };
    const found = existing.find(r => r.name === want.name);
    if (!found) {
        add({ repo, kind: 'create', message: `ruleset '${want.name}': ${describe(want)}`, run: () => send('POST', '/repos/{owner}/{repo}/rulesets', { ...p, ...want }) });
        return;
    }
    const actual = await readRuleset(repo, found);
    if (covers(normalize(want), normalize(actual))) return;
    add({
        repo,
        kind: 'update',
        message: `ruleset '${want.name}': ${describe(want)} (was: ${describe(actual)})`,
        run: () => send('PUT', '/repos/{owner}/{repo}/rulesets/{ruleset_id}', { ...p, ruleset_id: found.id, ...want }),
    });
}

/** The two rulesets of a branch, with the checks that `from` (its workflows, or those a PR leads to) produces; the classic protection goes once both stand. */
async function protectBranch(c: Consumer, branch: string, from: Consumer | null, rulesets: Ruleset[]): Promise<void> {
    const { repo } = c;
    const p = { owner: ORG, repo };
    const classic = await get<{ required_status_checks?: { checks?: { context: string }[] } }>('/repos/{owner}/{repo}/branches/{branch}/protection', { ...p, branch });
    const inClassic = (classic?.required_status_checks?.checks ?? []).map(x => x.context);
    const now = rulesets.find(r => r.name === checksRuleset(branch, [], false).name);
    const inRuleset = now ? requiredBy(await readRuleset(repo, now)) : [];

    const own = from ? ownJobs(from.workflows) : [];
    const produced = from ? producedChecks(from) : [];
    const { required, kept, dropped } = requiredChecks(produced, [...inRuleset, ...inClassic], own);
    // A file that cannot be read may hold the job of a required check, or a call that produces one.
    const unknown = (from?.unreadable ?? []).map(u => `cannot read ${u.file} (${u.reason})`).join(', ');
    const known = produced.length > 0 && unknown === '';
    if (!known) {
        const why = unknown || 'no check-pr or CI caller in its workflows';
        if (checksFrom !== null) stop(`#${checksFrom}: ${why}; nothing changed`);
        add({ repo, kind: 'todo', message: `${branch}: ${why}: its checks and classic protection stay as they are` });
    } else {
        for (const x of kept) add({ repo, kind: 'note', message: `${branch}: own check '${x}' stays required` });
        for (const x of dropped) {
            const gone = `${branch}: check '${x}' is no longer required: no job found that produces it`;
            // `<job> / pipeline` was a call to this repo, and its new name is in `required`. Any other was somebody's choice.
            const heirs = x.endsWith(' / pipeline') ? [] : optionalJobs(own, required);
            if (heirs.length > 0) add({ repo, kind: 'todo', message: `${gone}. Not required either, make it so if one took over: ${heirs.join(', ')}` });
            else if (inRuleset.includes(x)) add({ repo, kind: 'note', message: gone });
        }
        // Up to date only on the default branch of a repo without develop. Elsewhere a PR's head
        // is protected too (develop -> main, main -> develop, develop -> acceptance), so
        // "Update branch" would push onto it, which the rulesets refuse.
        await upsertRuleset(repo, rulesets, checksRuleset(branch, required, branch === c.defaultBranch && !c.hasDevelop));
    }
    await upsertRuleset(repo, rulesets, reviewRuleset(branch));
    const ours = [checksRuleset(branch, [], false).name, reviewRuleset(branch).name];
    for (const r of rulesets.filter(r => r.target === 'branch' && !ours.includes(r.name) && !r.name.startsWith('protect '))) {
        const include = (await readRuleset(repo, r)).conditions?.ref_name?.include ?? [];
        if (include.includes(`refs/heads/${branch}`) || include.includes('~ALL') || (branch === c.defaultBranch && include.includes('~DEFAULT_BRANCH'))) {
            add({ repo, kind: 'note', message: `ruleset '${r.name}' also applies to ${branch}; left alone` });
        }
    }
    if (classic && known) {
        const gone = inClassic.filter(x => !required.includes(x));
        add({
            repo,
            kind: 'remove',
            message: `classic branch protection on ${branch}${gone.length ? ` (its checks ${gone.join(', ')} are not required any more)` : ''}`,
            run: () => send('DELETE', '/repos/{owner}/{repo}/branches/{branch}/protection', { ...p, branch }),
        });
    }
}

/** The checks a ruleset requires. */
function requiredBy(rs: Ruleset): string[] {
    return (rs.rules ?? []).flatMap(r => ((r.parameters?.required_status_checks ?? []) as { context: string }[]).map(c => c.context));
}

/** --checks-from: the base branch of a PR requires the checks that the merge of the two produces. */
async function protectFromPullRequest(repo: string, number: number): Promise<string> {
    const p = { owner: ORG, repo };
    const c = await loadConsumer(repo);
    if (!c) stop(`cannot read ${ORG}/${repo}`);
    const pr = await get<PullRequest>('/repos/{owner}/{repo}/pulls/{pull_number}', { ...p, pull_number: number });
    const problem = pullRequestProblem(`${ORG}/${repo}`, number, pr, c.defaultBranch);
    if (pr === null || problem !== null) stop(problem ?? `${repo} has no pull request #${number}`);
    await protectBranch(c, pr.base.ref, await loadConsumer(repo, `refs/pull/${number}/merge`), await list<Ruleset>('/repos/{owner}/{repo}/rulesets', p));
    return pr.base.ref;
}

// --- environments -----------------------------------------------------------

interface Environment {
    name: string;
    deployment_branch_policy: { protected_branches: boolean; custom_branch_policies: boolean } | null;
    protection_rules?: { type: string; wait_timer?: number; prevent_self_review?: boolean; reviewers?: { type: string; reviewer: { id: number } }[] }[];
}

/** The environments a repo needs, with the branches and tags that may deploy to each; null: no rule. */
function wantedEnvironments(c: Consumer): Map<string, string[] | null> {
    const def = c.defaultBranch;
    const envs = new Map<string, string[] | null>();
    if (c.hasCi) envs.set('integration', null); // CI runs on every branch
    // Staging follows develop, when cd-gate sends it there; a repo without
    // develop, or with `branch-targets: ""`, deploys production only.
    // The default branch: workflow_run and the CMS's repository_dispatch run with that ref.
    if (c.staging) envs.set('staging', ['branch develop', `branch ${def}`]);
    if (c.acceptance) envs.set('acceptance', ['branch acceptance', `branch ${def}`]);
    if (c.deploys || c.publishes) envs.set('production', ['tag v*']);
    return envs;
}

/** The environment's name as it exists (or will), and whether this run creates it. */
interface EnvRef {
    name: string;
    created: boolean;
}

async function setupEnvironment(repo: string, existing: Environment[], name: string, allowed: string[] | null): Promise<EnvRef> {
    const p = { owner: ORG, repo };
    const policies = (allowed ?? []).map(a => {
        const [type, ...rest] = a.split(' ');
        return { type, name: rest.join(' ') };
    });
    const addPolicies = (env: string, missing: typeof policies) => async () => {
        for (const b of missing) await send('POST', '/repos/{owner}/{repo}/environments/{environment_name}/deployment-branch-policies', { ...p, environment_name: env, ...b });
    };
    const custom = { protected_branches: false, custom_branch_policies: true };

    const found = existing.find(e => e.name.toLowerCase() === name);
    if (!found) {
        add({
            repo,
            kind: 'create',
            message: `environment '${name}'${allowed ? `: ${allowed.join(', ')}` : ', no branch rule'}`,
            run: async () => {
                await send('PUT', '/repos/{owner}/{repo}/environments/{environment_name}', { ...p, environment_name: name, ...(allowed ? { deployment_branch_policy: custom } : {}) });
                await addPolicies(name, policies)();
            },
        });
        return { name, created: true };
    }
    const env = found.name; // GitHub ignores case; renaming would drop its secrets
    if (env !== name) add({ repo, kind: 'note', message: `environment '${env}' is not lowercase; renaming drops its secrets, so it stays` });
    if (allowed === null) {
        if (found.deployment_branch_policy !== null) add({ repo, kind: 'note', message: `environment '${env}' has a branch rule; CI runs on every branch` });
        return { name: env, created: false };
    }
    const policy = found.deployment_branch_policy;
    const current =
        policy?.custom_branch_policies === true
            ? ((await get<{ branch_policies: { name: string; type?: string }[] }>(`/repos/{owner}/{repo}/environments/{environment_name}/deployment-branch-policies`, { ...p, environment_name: env }))?.branch_policies ?? []).map(
                  b => `${b.type ?? 'branch'} ${b.name}`,
              )
            : [];
    const missing = policies.filter(b => !current.includes(`${b.type} ${b.name}`));
    if (policy?.custom_branch_policies !== true) {
        // Keep the environment's wait timer and reviewers: this PUT replaces its protection.
        const rules = found.protection_rules ?? [];
        const wait = rules.find(r => r.type === 'wait_timer')?.wait_timer;
        const reviewers = rules.find(r => r.type === 'required_reviewers');
        const was = policy === null ? 'any branch' : 'protected branches';
        add({
            repo,
            kind: 'update',
            message: `environment '${env}': ${allowed.join(', ')} (was: ${was})`,
            run: async () => {
                await send('PUT', '/repos/{owner}/{repo}/environments/{environment_name}', {
                    ...p,
                    environment_name: env,
                    deployment_branch_policy: custom,
                    ...(wait !== undefined ? { wait_timer: wait } : {}),
                    ...(reviewers
                        ? { prevent_self_review: reviewers.prevent_self_review ?? false, reviewers: (reviewers.reviewers ?? []).map(r => ({ type: r.type, id: r.reviewer.id })) }
                        : {}),
                });
                await addPolicies(env, missing)();
            },
        });
        return { name: env, created: false };
    }
    if (missing.length) {
        add({ repo, kind: 'update', message: `environment '${env}': allow ${missing.map(b => `${b.type} ${b.name}`).join(', ')}`, run: addPolicies(env, missing) });
    }
    for (const extra of current.filter(a => !allowed.includes(a))) add({ repo, kind: 'note', message: `environment '${env}' also allows ${extra}` });
    return { name: env, created: false };
}

// --- variables and secrets: names only; values are an admin's job ----------

async function names(route: string, params: Record<string, unknown>, key: 'variables' | 'secrets'): Promise<string[]> {
    return ((await get<Record<string, { name: string }[]>>(route, { ...params, per_page: 100 }))?.[key] ?? []).map(x => x.name);
}

/** `perBranch`: the workflows on each protected branch, for what must hold on all of them. */
async function todos(c: Consumer, perBranch: Consumer[], envs: Map<string, EnvRef>, existingEnvs: Environment[]): Promise<void> {
    const { repo } = c;
    const p = { owner: ORG, repo };
    const repoSecrets = await names('/repos/{owner}/{repo}/actions/secrets', p, 'secrets');
    if (c.deploys) {
        const onePassword = await usesOnePassword(c, [...envs.values()].filter(e => !e.created).map(e => e.name));
        const vars = [...(onePassword ? ['OP_VAULT', 'OP_ITEM'] : []), ...(c.swarm ? ['VM_SSH_HOST', 'VM_SSH_USER'] : []), ...(c.supabase ? ['SUPABASE_PROJECT_REF'] : [])];
        const secrets = [...(onePassword ? ['OP_SERVICE_ACCOUNT_TOKEN'] : []), ...(c.vercel ? ['VERCEL_TOKEN'] : []), ...(c.swarm ? ['VM_SSH_PRIVATE_KEY'] : []), ...(c.supabase ? ['SUPABASE_ACCESS_TOKEN'] : [])];
        const knownHostsOnRepo = repoSecrets.includes('VM_SSH_KNOWN_HOSTS');
        for (const e of ['staging', 'acceptance', 'production']) {
            const ref = envs.get(e);
            if (ref === undefined) continue;
            const env = ref.name;
            const q = { ...p, environment_name: env };
            const haveVars = ref.created ? [] : await names('/repos/{owner}/{repo}/environments/{environment_name}/variables', q, 'variables');
            const haveSecrets = ref.created ? [] : await names('/repos/{owner}/{repo}/environments/{environment_name}/secrets', q, 'secrets');
            const missingVars = vars.filter(v => !haveVars.includes(v));
            // A deploy secret at repo level is reported once below, as one to move.
            const missingSecrets = [...secrets.filter(s => !haveSecrets.includes(s) && !repoSecrets.includes(s)), ...(c.swarm && !knownHostsOnRepo && !haveSecrets.includes('VM_SSH_KNOWN_HOSTS') ? ['VM_SSH_KNOWN_HOSTS'] : [])];
            if (missingVars.length) add({ repo, kind: 'todo', message: `${env}: set variables ${missingVars.join(', ')}` });
            if (missingSecrets.length) add({ repo, kind: 'todo', message: `${env}: set secrets ${missingSecrets.join(', ')} (or at org level, invisible here)` });
        }
        for (const s of secrets.filter(s => repoSecrets.includes(s))) add({ repo, kind: 'todo', message: `${s} is a repo secret: move it to the environments` });
    }
    if (c.vercel) {
        const missing = ['VERCEL_ORG_ID', 'VERCEL_PROJECT_ID'].filter(s => !repoSecrets.includes(s));
        if (missing.length) add({ repo, kind: 'todo', message: `set repo secrets ${missing.join(', ')} (or at org level, invisible here)` });
    }
    await packageToken(c, perBranch, envs, existingEnvs, repoSecrets);
}

// The shared package PAT: on each environment whose jobs read it (lib/token.ts),
// and as a Dependabot secret. The value is in 1Password; see the standard.
async function packageToken(c: Consumer, perBranch: Consumer[], envs: Map<string, EnvRef>, existingEnvs: Environment[], repoSecrets: string[]): Promise<void> {
    const { repo } = c;
    const p = { owner: ORG, repo };
    let missing = 0;
    for (const e of tokenEnvironments(c.workflows)) {
        // github-pages is GitHub's own; the Pages todo above covers a repo without it.
        const gh = existingEnvs.find(x => x.name.toLowerCase() === e);
        const ref = envs.get(e) ?? (gh ? { name: gh.name, created: false } : undefined);
        if (ref === undefined) continue;
        const have = ref.created ? [] : await names('/repos/{owner}/{repo}/environments/{environment_name}/secrets', { ...p, environment_name: ref.name }, 'secrets');
        if (have.includes('CUSTOM_GITHUB_TOKEN')) continue;
        missing++;
        add({ repo, kind: 'todo', message: `${ref.name}: set secret CUSTOM_GITHUB_TOKEN (use-custom-token)` });
    }
    if (repoSecrets.includes('CUSTOM_GITHUB_TOKEN')) {
        // A repo secret is the fallback for every job, and its value cannot be read back:
        // remove it only once nothing leans on it, on any protected branch.
        const stays = 'the repo secret CUSTOM_GITHUB_TOKEN stays';
        if (perBranch.some(b => needsRepoToken(b.workflows))) add({ repo, kind: 'note', message: `${stays}: a job of the repo itself or a call to v1 reads it` });
        else if (perBranch.some(b => b.unreadable.length > 0)) add({ repo, kind: 'note', message: `${stays}: a workflow file that cannot be read may need it` });
        else if (missing > 0) add({ repo, kind: 'note', message: 'repo secret CUSTOM_GITHUB_TOKEN goes once the environments above have it' });
        else add({ repo, kind: 'remove', message: 'repo secret CUSTOM_GITHUB_TOKEN (the environments have it)', run: () => send('DELETE', '/repos/{owner}/{repo}/actions/secrets/{secret_name}', { ...p, secret_name: 'CUSTOM_GITHUB_TOKEN' }) });
    }
    // A run that Dependabot starts gets only Dependabot secrets, and those have no environments.
    if (dependabotNeedsToken(await readFile(repo, '.github/dependabot.yml'))) {
        const dep = await names('/repos/{owner}/{repo}/dependabot/secrets', p, 'secrets');
        if (!dep.includes('CUSTOM_GITHUB_TOKEN')) add({ repo, kind: 'todo', message: 'set Dependabot secret CUSTOM_GITHUB_TOKEN: dependabot.yml reads GitHub Packages with it' });
    }
}

// --- per repo ---------------------------------------------------------------

const base = checksFrom === null ? null : await protectFromPullRequest(repos[0]!, checksFrom);

for (const repo of base === null ? repos : []) {
    const p = { owner: ORG, repo };
    const c = await loadConsumer(repo);
    if (!c) {
        add({ repo, kind: 'note', message: 'cannot read repo' });
        continue;
    }
    for (const u of c.unreadable) add({ repo, kind: 'note', message: `${u.file}: ${u.reason}; the workflows decide what is set up` });
    if (!c.calls) {
        add({ repo, kind: 'note', message: `calls nothing from ${ORG}/workflows: nothing to set up` });
        continue;
    }
    const def = c.defaultBranch;

    // Environments first: the deploy branches' rules hold even while the rest is set up.
    const existingEnvs = (await get<{ environments: Environment[] }>('/repos/{owner}/{repo}/environments', p))?.environments ?? [];
    const envs = new Map<string, EnvRef>();
    const wanted = wantedEnvironments(c);
    for (const [name, allowed] of wanted) envs.set(name, await setupEnvironment(repo, existingEnvs, name, allowed));
    // github-pages and copilot are GitHub's own (cd-pages, the Copilot coding agent).
    const standard = ['integration', 'staging', 'acceptance', 'production', 'github-pages', 'copilot'];
    for (const e of existingEnvs.filter(e => !standard.includes(e.name.toLowerCase()))) {
        add({ repo, kind: 'note', message: `environment '${e.name}' is not part of the standard` });
    }

    // Two rulesets per protected branch; the classic protection goes once both stand.
    const rulesets = await list<Ruleset>('/repos/{owner}/{repo}/rulesets', p);
    const branches = [def, ...(['develop', 'acceptance'] as const).filter(b => b !== def && (b === 'develop' ? c.hasDevelop : c.hasAcceptance))];
    // Only seniors create release tags, so only a senior deploys to production.
    // Also for a repo whose release publishes Pages: the tag is how it goes live.
    const tagged = wanted.has('production') || c.releases;
    const perBranch: Consumer[] = [c];
    for (const branch of branches) {
        // The checks a PR to this branch gets come from the workflows on this branch:
        // during a migration develop runs v2 while the default branch still runs v1.
        const onBranch: Consumer | null = branch === c.workflowsFrom ? c : await loadConsumer(repo, branch);
        if (onBranch && onBranch !== c) perBranch.push(onBranch);
        await protectBranch(c, branch, onBranch, rulesets);
    }

    if (tagged) await upsertRuleset(repo, rulesets, tagRuleset());

    // Dependabot alerts: what is known to be vulnerable on the default branch. Turning them
    // on turns on the dependency graph too. Security updates stay off: they open PRs against
    // main, which check-pr refuses for dependabot/* when there is develop (Task 33).
    if ((await get('/repos/{owner}/{repo}/vulnerability-alerts', p)) === null) {
        add({ repo, kind: 'update', message: 'Dependabot alerts on (and the dependency graph)', run: () => send('PUT', '/repos/{owner}/{repo}/vulnerability-alerts', p) });
    }

    // CODEOWNERS asks its owners for a review on every PR. The branches are protected,
    // so removing it takes a PR: a todo, not a change.
    for (const { branch, file } of await readCodeowners(c)) {
        const f = codeownersFinding(branch, file);
        if (f) add({ repo, kind: 'todo', message: f });
    }

    // Pages published from a release: the github-pages environment (GitHub makes it)
    // must allow the release tags. Other rules on it (develop, for a Storybook on
    // every push) stay.
    if (c.pagesOnRelease) {
        const gh = existingEnvs.find(e => e.name === 'github-pages');
        if (!gh) add({ repo, kind: 'todo', message: "github-pages: enable Pages (source: GitHub Actions) first; then run again to allow tags v*" });
        else {
            const q = { ...p, environment_name: 'github-pages' };
            const current = ((await get<{ branch_policies: { name: string; type?: string }[] }>('/repos/{owner}/{repo}/environments/{environment_name}/deployment-branch-policies', q))?.branch_policies ?? []).map(b => `${b.type ?? 'branch'} ${b.name}`);
            if (gh.deployment_branch_policy?.custom_branch_policies !== true) {
                add({ repo, kind: 'update', message: "environment 'github-pages': tag v* (was: any branch)", run: async () => {
                    await send('PUT', '/repos/{owner}/{repo}/environments/{environment_name}', { ...q, deployment_branch_policy: { protected_branches: false, custom_branch_policies: true } });
                    await send('POST', '/repos/{owner}/{repo}/environments/{environment_name}/deployment-branch-policies', { ...q, name: 'v*', type: 'tag' });
                } });
            } else if (!current.includes('tag v*')) {
                add({ repo, kind: 'update', message: "environment 'github-pages': allow tag v*", run: () => send('POST', '/repos/{owner}/{repo}/environments/{environment_name}/deployment-branch-policies', { ...q, name: 'v*', type: 'tag' }) });
            }
        }
    }

    await todos(c, perBranch, envs, existingEnvs);
}

const changes = items.filter(i => i.run);
if (changes.length === 0) {
    console.log('no changes');
} else if (!apply) {
    console.log(`${changes.length} change(s); dry run, run again with --apply to make them`);
} else {
    for (const i of changes) await i.run?.();
    console.log(`${changes.length} change(s) made`);
}
if (base !== null && changes.length > 0) console.log(`merge #${checksFrom} right after this: other open PRs to ${base} report the new names only once updated`);
