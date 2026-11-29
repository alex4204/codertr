// A stand-in for the incoming request that `next/headers` exposes on the
// server: the visitor's cookie jar and request headers. tests/setup.ts mocks
// `next/headers` with it, and tests arrange or inspect it directly.

type Cookie = {
    name: string;
    value: string;
    maxAge?: number;
    expires?: Date | number;
};

// Like a browser, a cookie set with no lifetime left is a deletion.
const isExpired = ({ maxAge, expires }: Cookie) =>
    maxAge === 0 || (expires !== undefined && Number(expires) <= Date.now());

const jar = new Map<string, string>();

const cookieStore = {
    get: (name: string) =>
        jar.has(name) ? { name, value: jar.get(name) ?? "" } : undefined,
    has: (name: string) => jar.has(name),
    set: (cookie: Cookie) =>
        isExpired(cookie)
            ? jar.delete(cookie.name)
            : jar.set(cookie.name, cookie.value),
    delete: (name: string) => jar.delete(name),
};

const requestContext = {
    jar,
    cookies: cookieStore,
    headers: new Headers(),
    reset: () => {
        jar.clear();
        [...requestContext.headers.keys()].forEach((key) =>
            requestContext.headers.delete(key),
        );
    },
};

export { requestContext };
