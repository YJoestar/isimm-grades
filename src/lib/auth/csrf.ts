/**
 * Same-origin check for state-changing JSON endpoints that authenticate with
 * cookies. Defense-in-depth alongside SameSite=Lax cookies.
 *
 * - Modern browsers send `Sec-Fetch-Site`; `cross-site` is always rejected.
 * - When `Origin` is present, its host must match `X-Forwarded-Host` (first
 *   entry, set by Vercel/proxy) or the `Host` header. Comparing hostnames rather
 *   than full URLs avoids TLS-termination http/https mismatches behind Vercel.
 * - Requests without `Origin` (server-to-server, CLI, test runners) pass unless
 *   `Sec-Fetch-Site: cross-site` was explicitly sent.
 */
export function isSameOriginRequest(request: Request): boolean {
  const headers = request.headers;
  const fetchSite = headers.get('sec-fetch-site')?.trim().toLowerCase();
  if (fetchSite === 'cross-site') return false;

  const origin = headers.get('origin');
  if (!origin) return true;

  let originHost: string;
  try {
    originHost = new URL(origin).host.toLowerCase();
  } catch {
    return false;
  }

  const forwardedHost = headers
    .get('x-forwarded-host')
    ?.split(',')[0]
    ?.trim()
    .toLowerCase();
  const host = (forwardedHost || headers.get('host') || '').trim().toLowerCase();
  return Boolean(host) && originHost === host;
}
