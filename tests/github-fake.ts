// A GitHub for the consumer scripts to run against: preload it with
// `node --import`. FAKE_GITHUB holds the answers, as JSON: `rest` by path
// (without its query), and `workflows` by `<repo>@<ref>`, a file by its text or
// null for one GitHub cuts off; null instead of the files is a GraphQL error.
// `limited` is a list of REST paths GitHub refuses because the rate limit is used up.
// Everything else is a 404, as GitHub answers for what is not configured or not
// visible. A write changes nothing: it is
// printed as `WRITE <method> <path> <body>`, so a test sees what would be sent.
interface Answers {
    rest: Record<string, unknown>;
    workflows: Record<string, Record<string, string | null> | null>;
    limited?: string[];
}
const answers = JSON.parse(process.env.FAKE_GITHUB ?? '{"rest":{},"workflows":{}}') as Answers;

const json = (status: number, body: unknown, headers: Record<string, string> = {}): Response =>
    new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', ...headers } });

globalThis.fetch = async (input, init): Promise<Response> => {
    const url = new URL(String(input instanceof Request ? input.url : input));
    const method = init?.method ?? 'GET';
    const body = typeof init?.body === 'string' ? init.body : '';
    if (url.pathname === '/graphql') {
        const { repo, folder } = (JSON.parse(body) as { variables: { repo: string; folder: string } }).variables;
        const files = answers.workflows[`${repo}@${folder.split(':')[0]}`];
        if (files === null) return json(200, { data: null, errors: [{ type: 'FORBIDDEN', message: 'Resource not accessible' }] });
        const entries = Object.entries(files ?? {}).map(([name, text]) => ({ name, type: 'blob', object: { text: text ?? 'name: cut off', isTruncated: text === null } }));
        return json(200, { data: { repository: { object: files ? { entries } : null } } });
    }
    if (method !== 'GET') {
        console.log(`WRITE ${method} ${url.pathname} ${body}`);
        return json(200, {});
    }
    if (answers.limited?.includes(url.pathname)) return json(403, { message: 'API rate limit exceeded for user ID 1.' }, { 'x-ratelimit-remaining': '0', 'x-ratelimit-reset': '1798466047' });
    const found = answers.rest[decodeURIComponent(url.pathname)];
    return found === undefined ? json(404, { message: 'Not Found' }) : json(200, found);
};
