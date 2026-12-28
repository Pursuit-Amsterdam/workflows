// A GitHub for the consumer scripts to run against: preload it with
// `node --import`. FAKE_GITHUB holds the answers, as JSON: `rest` by path
// (without its query), and `workflows` by `<repo>@<ref>`, a file by its text or
// null for one GitHub cuts off; null instead of the files is a GraphQL error.
// Everything else is a 404, as GitHub answers for what is not configured or not
// visible. A write changes nothing: it is
// printed as `WRITE <method> <path> <body>`, so a test sees what would be sent.
interface Answers {
    rest: Record<string, unknown>;
    workflows: Record<string, Record<string, string | null> | null>;
}
const answers = JSON.parse(process.env.FAKE_GITHUB ?? '{"rest":{},"workflows":{}}') as Answers;

const json = (status: number, body: unknown): Response => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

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
    const found = answers.rest[decodeURIComponent(url.pathname)];
    return found === undefined ? json(404, { message: 'Not Found' }) : json(200, found);
};
