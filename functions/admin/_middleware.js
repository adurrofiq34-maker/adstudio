// Hanya berjalan sebagai Cloudflare Pages Function, tidak dikirim sebagai aset browser.
const ADMIN_EMAILS = new Set([
  'rofiqm1993@gmail.com',
  'adurrofiq34@gmail.com'
]);

const deny = (status) => new Response('Akses admin tidak tersedia.', {
  status,
  headers: { 'Cache-Control': 'no-store', 'Content-Type': 'text/plain; charset=utf-8' }
});

function decodeBase64Url(value) {
  const normalized = value.replace(/-/g, '+').replace(/_/g, '/');
  return Uint8Array.from(atob(normalized.padEnd(Math.ceil(normalized.length / 4) * 4, '=')), char => char.charCodeAt(0));
}

export async function verifyAdmin(request, env, fetchCerts = fetch, now = Date.now()) {
  const team = String(env.ACCESS_TEAM_DOMAIN || '').trim().toLowerCase();
  const audience = String(env.ACCESS_AUD || '').trim();
  if (!/^[a-z0-9-]+\.cloudflareaccess\.com$/.test(team) || !audience) return null;
  const token = request.headers.get('Cf-Access-Jwt-Assertion') || '';
  const parts = token.split('.');
  if (parts.length !== 3 || parts.some(part => !part || part.length > 8192)) return null;

  try {
    const header = JSON.parse(new TextDecoder().decode(decodeBase64Url(parts[0])));
    const claims = JSON.parse(new TextDecoder().decode(decodeBase64Url(parts[1])));
    const seconds = Math.floor(now / 1000);
    if (header.alg !== 'RS256' || typeof header.kid !== 'string') return null;
    if (claims.iss !== `https://${team}` || !Array.isArray(claims.aud) || !claims.aud.includes(audience)) return null;
    if (typeof claims.exp !== 'number' || claims.exp <= seconds || typeof claims.nbf !== 'number' || claims.nbf > seconds) return null;
    const email = typeof claims.email === 'string' ? claims.email.trim().toLowerCase() : '';
    if (!ADMIN_EMAILS.has(email)) return null;

    const certResponse = await fetchCerts(`https://${team}/cdn-cgi/access/certs`);
    if (!certResponse.ok) return null;
    const certs = await certResponse.json();
    const jwk = certs.keys?.find(key => key.kid === header.kid && key.kty === 'RSA');
    if (!jwk) return null;
    const key = await crypto.subtle.importKey('jwk', jwk, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
    const signed = new TextEncoder().encode(`${parts[0]}.${parts[1]}`);
    const valid = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, decodeBase64Url(parts[2]), signed);
    return valid ? email : null;
  } catch {
    return null;
  }
}

export async function onRequest(context) {
  const email = await verifyAdmin(context.request, context.env);
  if (!email) return deny(context.env.ACCESS_TEAM_DOMAIN && context.env.ACCESS_AUD ? 403 : 503);
  context.data.adminEmail = email;
  const response = await context.next();
  const headers = new Headers(response.headers);
  headers.set('Cache-Control', 'no-store');
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}
