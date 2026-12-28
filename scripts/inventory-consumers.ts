// What each consumer keeps itself next to these workflows: its own jobs, and
// the files that deploy, back up or provision it. Read-only. The review of a repo
// starts from this list: the same job in two repos is a candidate for v2.
//
//   pnpm consumer:inventory                      # every non-archived repo that uses this repo
//   pnpm consumer:inventory -- gp-map-webapp tms-test
//
// One line per item: <repo>  <kind>  <what>. Kinds: job, file and note (a repo
// or workflow file that cannot be read). It reads develop where a repo has it,
// else the default branch. A job is `required` or `not required` on that
// branch when its workflow runs on pull requests, `-` when it does not, and
// `unknown` when the rules cannot be read. An own job is no deviation from the
// standard, so this is not part of the audit, and it exits 0; the last line says
// when repos could not be read and the numbers are incomplete.
// Needs the local `gh` login, or GH_TOKEN.
import { loadConsumer } from './lib/consumer.ts';
import { ORG, get, orgRepos } from './lib/github.ts';
import { ownFiles, ownJobs, producesCheck, runsOnPr } from './lib/inventory.ts';
import { limiter } from './lib/pool.ts';

interface Rule {
    type: string;
    parameters?: { required_status_checks?: { context: string }[] };
}
/** A branch with a summary of its classic protection, which the protection route shows to admins only. */
interface Branch {
    protection?: { required_status_checks?: { contexts?: string[] } };
}
interface Result {
    /** Whether the repo calls these workflows; null when it cannot be read. */
    calls: boolean | null;
    lines: { kind: 'job' | 'file' | 'note'; what: string }[];
}

/** The required checks on a branch, from rulesets and classic protection; null when they cannot be read. */
async function requiredOn(repo: string, branch: string): Promise<string[] | null> {
    const p = { owner: ORG, repo, branch };
    const rules = await get<Rule[]>('/repos/{owner}/{repo}/rules/branches/{branch}', p);
    const classic = await get<Branch>('/repos/{owner}/{repo}/branches/{branch}', p);
    if (rules === null || classic === null) return null;
    return [...rules.flatMap(r => (r.parameters?.required_status_checks ?? []).map(c => c.context)), ...(classic.protection?.required_status_checks?.contexts ?? [])];
}

async function inventory(repo: string): Promise<Result> {
    const first = await loadConsumer(repo);
    if (!first) return { calls: null, lines: [{ kind: 'note', what: 'cannot read repo' }] };
    if (!first.calls) return { calls: false, lines: [] };
    const c = first.hasDevelop && first.workflowsFrom !== 'develop' ? ((await loadConsumer(repo, 'develop')) ?? first) : first;
    const branch = c.workflowsFrom;
    const [required, tree] = await Promise.all([
        requiredOn(repo, branch),
        get<{ tree: { path: string; type: string }[]; truncated: boolean }>('/repos/{owner}/{repo}/git/trees/{branch}', { owner: ORG, repo, branch, recursive: '1' }),
    ]);

    const lines: Result['lines'] = c.unreadable.map(u => ({ kind: 'note', what: `${u.file}: ${u.reason}` }));
    for (const j of ownJobs(c.workflows)) {
        const check = !runsOnPr(j) ? '-' : required === null ? 'unknown' : required.some(r => producesCheck(j, r)) ? 'required' : 'not required';
        lines.push({ kind: 'job', what: `${j.file} › ${j.id}  on ${j.triggers.join(', ')}  ${check}  ${j.calls ? `calls ${j.calls}` : j.steps.join(' | ')}` });
    }
    if (tree === null) lines.push({ kind: 'note', what: `cannot read the files on ${branch}` });
    else if (tree.truncated) lines.push({ kind: 'note', what: `too many files on ${branch}: GitHub cut the list, so own files may be missing` });
    for (const f of ownFiles((tree?.tree ?? []).filter(t => t.type === 'blob').map(t => t.path))) lines.push({ kind: 'file', what: f });
    return { calls: true, lines };
}

/** One repo that GitHub refuses must not end a round over all of them. */
function unreadable(err: unknown): Result {
    return { calls: null, lines: [{ kind: 'note', what: `cannot read repo: ${err instanceof Error ? err.message.trim().split('\n').at(-1) : String(err)}` }] };
}

const args = process.argv.slice(2).filter(a => a !== '--');
const repos = args.length > 0 ? args : (await orgRepos()).filter(r => r !== 'workflows');
const run = limiter(8);
const results = await Promise.all(repos.map(repo => run(async () => ({ repo, ...(await inventory(repo).catch(unreadable)) }))));

for (const { repo, calls, lines } of results) {
    if (calls === false && args.length > 0) lines.push({ kind: 'note', what: `calls nothing from ${ORG}/workflows` });
    for (const l of lines) console.log(`${repo.padEnd(34)} ${l.kind.padEnd(5)} ${l.what}`);
}
const consumers = results.filter(r => r.calls);
const count = (kind: string): number => consumers.flatMap(r => r.lines).filter(l => l.kind === kind).length;
const withOwn = consumers.filter(r => r.lines.some(l => l.kind !== 'note')).length;
console.log(`\n${count('job')} own job(s) and ${count('file')} own file(s) in ${withOwn} of ${consumers.length} consumer repo(s).`);
const unread = results.filter(r => r.calls === null).length;
if (unread > 0) console.log(`${unread} repo(s) could not be read: these numbers are incomplete.`);
