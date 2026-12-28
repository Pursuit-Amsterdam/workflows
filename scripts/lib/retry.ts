// Trying a GitHub call again: the pure part, without GitHub access, so it can
// be tested without a token. github.ts applies it to every GET.

/**
 * A failure on GitHub's side (5xx) or on the way there (no status at all). A 4xx
 * is an answer, and so is a GraphQL error with a type (NOT_FOUND, FORBIDDEN):
 * those come without a status. Its own failures GraphQL reports without a type.
 */
export function transient(err: unknown): boolean {
    const { status: code, errors } = (typeof err === 'object' && err !== null ? err : {}) as { status?: unknown; errors?: unknown };
    if (Array.isArray(errors) && errors.length > 0 && errors.every((e: { type?: string } | null) => e?.type)) return false;
    const status = code === undefined ? undefined : Number(code);
    return status === undefined || status >= 500;
}

/**
 * Refused for the number of calls, not for a lack of rights: GitHub answers both
 * with a 403. `x-ratelimit-remaining: 0` alone does not tell them apart, since the
 * last call of the hour can be a real answer.
 */
export function rateLimited(err: unknown): boolean {
    const { status, message, response } = (typeof err === 'object' && err !== null ? err : {}) as { status?: unknown; message?: unknown; response?: { headers?: Record<string, unknown> } };
    if (Number(status) === 429) return true;
    return Number(status) === 403 && (/rate limit/i.test(String(message)) || response?.headers?.['retry-after'] !== undefined);
}

const sleep = (ms: number): Promise<void> => new Promise(resolve => setTimeout(resolve, ms));

/** `fn`, tried again after a transient failure: `attempts` in all, waiting 1 s, 2 s, ... in between. */
export async function retrying<T>(fn: () => Promise<T>, { attempts = 3, wait = sleep }: { attempts?: number; wait?: (ms: number) => Promise<void> } = {}): Promise<T> {
    for (let attempt = 1; ; attempt++) {
        try {
            return await fn();
        } catch (err) {
            if (attempt >= attempts || !transient(err)) throw err;
            await wait(1000 * attempt);
        }
    }
}
