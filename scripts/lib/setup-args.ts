// The command line of setup-consumer: the pure part, without GitHub access,
// so it can be tested without a token.

const USAGE = 'usage: pnpm consumer:setup -- <repo>... [--apply]\n       pnpm consumer:setup -- <repo> --checks-from <pull request number> [--apply]';

export interface SetupArgs {
    repos: string[];
    apply: boolean;
    /** The PR whose check names its base branch must require; null for the whole setup. */
    checksFrom: number | null;
}

/** The arguments; a string is what is wrong with them. */
export function setupArgs(argv: string[]): SetupArgs | string {
    const out: SetupArgs = { repos: [], apply: false, checksFrom: null };
    const rest = argv.filter(a => a !== '--');
    for (let i = 0; i < rest.length; i++) {
        const a = rest[i]!;
        if (a === '--apply') out.apply = true;
        else if (a === '--checks-from') {
            const n = rest[++i] ?? '';
            if (!/^[1-9]\d*$/.test(n)) return `--checks-from takes a pull request number, got '${n}'\n${USAGE}`;
            out.checksFrom = Number(n);
        } else if (a.startsWith('--')) return `unknown option ${a}\n${USAGE}`;
        else out.repos.push(a);
    }
    if (out.repos.length === 0) return USAGE;
    if (out.checksFrom !== null && out.repos.length > 1) return `--checks-from takes one repo, got ${out.repos.join(', ')}\n${USAGE}`;
    return out;
}

export interface PullRequest {
    state: string;
    head: { ref: string; repo: { full_name: string } | null };
    base: { ref: string };
    /** null while GitHub is still working it out. */
    mergeable: boolean | null;
}

/** Why --checks-from cannot use this PR; null when it can. */
export function pullRequestProblem(repo: string, number: number, pr: PullRequest | null, defaultBranch: string): string | null {
    if (pr === null) return `${repo} has no pull request #${number}`;
    if (pr.state !== 'open') return `#${number} is ${pr.state}: after the merge, run without --checks-from`;
    if (pr.head.repo?.full_name !== repo) return `#${number} comes from a fork: its workflows do not decide what ${repo} requires`;
    if (![defaultBranch, 'develop', 'acceptance'].includes(pr.base.ref)) return `#${number} goes to ${pr.base.ref}, which has no rulesets`;
    if (pr.mergeable === false) return `#${number} has conflicts with ${pr.base.ref}: GitHub runs no checks on it until those are solved`;
    if (pr.mergeable === null) return `GitHub is still merging #${number} into ${pr.base.ref} to test it: run this again in a few seconds`;
    return null;
}
