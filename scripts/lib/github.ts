// GitHub access for the consumer scripts. The token comes from GH_TOKEN or
// GITHUB_TOKEN (the audit workflow passes its GitHub App token), else from the
// local `gh` login.
import { execFileSync } from 'node:child_process';
import { Octokit } from '@octokit/rest';
import { rateLimited, retrying } from './retry.ts';

export const ORG = 'Pursuit-Amsterdam';

function token(): string {
    const fromEnv = process.env.GH_TOKEN || process.env.GITHUB_TOKEN;
    if (fromEnv) return fromEnv;
    try {
        return execFileSync('gh', ['auth', 'token'], { encoding: 'utf8' }).trim();
    } catch {
        throw new Error('No GitHub token: set GH_TOKEN or log in with `gh auth login`.');
    }
}

// A 404 or 403 is an answer here ("not configured", "not visible"), not a
// problem: Octokit's own request log would print one line per such call.
// Any other failure is thrown by get() and list(), so nothing is lost.
const quiet = (): void => {};
export const octokit = new Octokit({ auth: token(), log: { debug: quiet, info: quiet, warn: quiet, error: quiet } });

// Octokit sends no X-GitHub-Api-Version, so GitHub answers with 2022-11-28,
// which it retires on 10 Mar 2028 and flags with Deprecation/Sunset headers
// that @octokit/request prints as warnings. Pin the current version instead.
// Changes since 2022-11-28 that touch these scripts: none (a directory
// listing reports submodules as type "submodule" instead of "file").
export const GITHUB_API_VERSION = '2026-03-10';
octokit.hook.before('request', options => {
    options.headers['x-github-api-version'] ??= GITHUB_API_VERSION;
});

// GitHub sometimes answers a read with a 502 ("We had issues producing the
// response"); one such call must not end a run over every repo. Reads are
// tried again; a write is not, so it never happens twice.
octokit.hook.wrap('request', (request, options) => (options.method === 'GET' ? retrying(async () => request(options)) : request(options)));

/** Whether GitHub says that something does not exist, or that this token may not see it (404, 403). */
function notVisible(err: unknown): boolean {
    if (rateLimited(err)) throw new Error("GitHub's rate limit is used up (at most an hour): run this again later", { cause: err });
    const status = typeof err === 'object' && err !== null && 'status' in err ? Number(err.status) : undefined;
    return status === 404 || status === 403;
}

/**
 * GET a route; null when it does not exist or this token may not see it
 * (404, 403). Any other error is thrown, a used-up rate limit too (also a 403):
 * an audit must not read a failure as "not configured".
 */
export async function get<T>(route: string, params: Record<string, unknown> = {}): Promise<T | null> {
    try {
        const res = await octokit.request(`GET ${route}`, params);
        return res.data as T;
    } catch (err) {
        if (notVisible(err)) return null;
        throw err;
    }
}

/** Every page of a list route; [] when it does not exist or is not visible. */
export async function list<T>(route: string, params: Record<string, unknown> = {}): Promise<T[]> {
    try {
        return (await octokit.paginate(`GET ${route}`, { per_page: 100, ...params })) as T[];
    } catch (err) {
        if (notVisible(err)) return [];
        throw err;
    }
}

/** A file's content on `ref` (default: the default branch); null when it does not exist. */
export async function readFile(repo: string, path: string, ref?: string): Promise<string | null> {
    return get<string>(`/repos/{owner}/{repo}/contents/{path}`, {
        owner: ORG,
        repo,
        path,
        ...(ref ? { ref } : {}),
        mediaType: { format: 'raw' },
    });
}

/**
 * The files directly in a folder on `ref`, with their text (null for one GitHub
 * does not show as text); [] when there is no such folder. One request for all
 * of them, where readFile takes one per file.
 */
export async function readFolder(repo: string, path: string, ref: string): Promise<{ name: string; text: string | null }[]> {
    interface Folder {
        repository: { object: { entries?: { name: string; type: string; object: { text?: string | null; isTruncated?: boolean } | null }[] } | null };
    }
    const query = `query ($owner: String!, $repo: String!, $folder: String!) {
        repository(owner: $owner, name: $repo) {
            object(expression: $folder) { ... on Tree { entries { name type object { ... on Blob { text isTruncated } } } } }
        }
    }`;
    // A read, but over POST: the hook above does not try it again.
    const data = await retrying(() => octokit.graphql<Folder>(query, { owner: ORG, repo, folder: `${ref}:${path}` }));
    return (data.repository.object?.entries ?? []).filter(e => e.type === 'blob').map(e => ({ name: e.name, text: e.object?.isTruncated ? null : (e.object?.text ?? null) }));
}

export async function exists(repo: string, path: string): Promise<boolean> {
    return (await get(`/repos/{owner}/{repo}/contents/{path}`, { owner: ORG, repo, path })) !== null;
}

/** Every non-archived repo of the org, by name. */
export async function orgRepos(): Promise<string[]> {
    const repos = await list<{ name: string; archived: boolean }>(`/orgs/{org}/repos`, { org: ORG, type: 'all' });
    return repos
        .filter(r => !r.archived)
        .map(r => r.name)
        .sort();
}
