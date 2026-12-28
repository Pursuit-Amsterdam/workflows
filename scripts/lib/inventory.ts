// What a consumer repo keeps itself next to Pursuit-Amsterdam/workflows: its
// own jobs, its deploy files, and which required checks those jobs produce.
// Pure functions; inventory-consumers and setup-consumer read GitHub.
import { jobs, triggers, type Workflow } from './workflow.ts';

// Not ORG from github.ts: importing that asks for a token, and the tests run without one.
const OURS = 'Pursuit-Amsterdam/workflows/';
const STEP_LENGTH = 60;

export interface OwnJob {
    file: string;
    id: string;
    /** `name:` of the job, else its id: what GitHub calls the check. */
    name: string;
    matrix: boolean;
    /** `uses:` of a reusable workflow that is not ours; null for a job with steps. */
    calls: string | null;
    triggers: string[];
    /** Each step by its name, else its `uses`, else the first line of its `run`. */
    steps: string[];
}

function stepLabel(step: unknown): string {
    const s = (typeof step === 'object' && step !== null ? step : {}) as Record<string, unknown>;
    return String(s.name ?? s.uses ?? s.run ?? '').trim().split('\n')[0]!.slice(0, STEP_LENGTH);
}

/** Every job that does not call a workflow of this repo. */
export function ownJobs(workflows: Workflow[]): OwnJob[] {
    return workflows.flatMap(wf =>
        jobs(wf)
            .filter(([, j]) => !String(j.uses ?? '').startsWith(OURS))
            .map(([id, j]) => ({
                file: wf.file,
                id,
                name: typeof j.name === 'string' ? j.name : id,
                matrix: typeof j.strategy === 'object' && j.strategy !== null && 'matrix' in j.strategy,
                calls: typeof j.uses === 'string' ? j.uses : null,
                triggers: Object.keys(triggers(wf)),
                steps: Array.isArray(j.steps) ? j.steps.map(stepLabel) : [],
            })),
    );
}

/** Whether the job runs for a pull request. */
export function runsOnPr(job: OwnJob): boolean {
    return job.triggers.some(t => t === 'pull_request' || t === 'pull_request_target');
}

/** Whether a PR can show the job as a check: a push or merge queue run reports on a commit too, a release or a workflow_run does not. */
function reportsOnPr(job: OwnJob): boolean {
    return runsOnPr(job) || job.triggers.some(t => t === 'push' || t === 'merge_group');
}

const EXPRESSION = /\$\{\{.*?\}\}/;
const escape = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Whether GitHub can report `context` for this job: its name, with the matrix
 * values in brackets, and `<name> / <job>` when it calls a workflow. An
 * expression in the name stands for any text; a name with no letter or digit
 * outside its expressions says nothing about the check, so it matches none.
 */
export function producesCheck(job: OwnJob, context: string): boolean {
    const text = job.name.split(EXPRESSION);
    if (!/[\p{L}\p{N}]/u.test(text.join(''))) return false;
    const pattern = `^${text.map(escape).join('.+')}${job.matrix ? '( \\(.+\\))?' : ''}${job.calls ? ' / .+' : ''}$`;
    return new RegExp(pattern).test(context);
}

const ROOT_FOLDER = /^(infra|backup|deploy|ops)\//;
const ACTION = /^\.github\/actions\/[^/]+/;
const TASK_FILE = /(^|\/)(Makefile|justfile|Jenkinsfile)$/;
// Not under src/: that is a package that happens to be called scripts.
const SCRIPT = /(^|\/)(scripts?|bin)\/((?!src\/)[^/]+\/)*[^/]*(deploy|release|backup|rollback|provision|publish|migrate|smoke)[^/]*\.(sh|ts|js|mjs|py)$/;

/** The files on `paths` that build, deploy or guard the app outside the workflows; a folder of them is one line. */
export function ownFiles(paths: string[]): string[] {
    const found = paths
        .filter(p => !/(^|\/)node_modules\//.test(p))
        .flatMap(p => ACTION.exec(p)?.[0] ?? ROOT_FOLDER.exec(p)?.[0] ?? (TASK_FILE.test(p) || SCRIPT.test(p) ? p : []));
    return [...new Set(found)].sort();
}

/**
 * The checks to require on a branch: what the calls to this repo produce, and
 * every own check that is required already (`kept`). `dropped` is required now
 * but no job shows it on a PR any more, so it would block every PR.
 */
export function requiredChecks(produced: string[], existing: string[], own: OwnJob[]): { required: string[]; kept: string[]; dropped: string[] } {
    const others = [...new Set(existing)].filter(x => !produced.includes(x)).sort();
    const kept = others.filter(x => own.some(j => reportsOnPr(j) && producesCheck(j, x)));
    return { required: [...produced, ...kept].sort(), kept, dropped: others.filter(x => !kept.includes(x)) };
}

/** The own jobs that run for a PR while no check in `required` is theirs: a red one blocks nothing. */
export function optionalJobs(own: OwnJob[], required: string[]): string[] {
    return own.filter(j => runsOnPr(j) && !required.some(x => producesCheck(j, x))).map(j => j.name);
}
