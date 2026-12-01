import assert from 'node:assert/strict';
import { generateKeyPairSync, sign, webcrypto } from 'node:crypto';
import { readFileSync } from 'node:fs';

globalThis.crypto ??= webcrypto;
const source = readFileSync('functions/admin/_middleware.js', 'utf8');
const { verifyAdmin, onRequest } = await import(`data:text/javascript,${encodeURIComponent(source)}`);
const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
const jwk = publicKey.export({ format: 'jwk' });
jwk.kid = 'uji';
const env = { ACCESS_TEAM_DOMAIN: 'uji.cloudflareaccess.com', ACCESS_AUD: 'admin-adstudio' };
const certs = async () => Response.json({ keys: [jwk] });
const now = Date.now();
const sec = Math.floor(now / 1000);
function token(email, changes = {}) {
  const b64 = value => Buffer.from(JSON.stringify(value)).toString('base64url');
  const head = b64({ alg: 'RS256', kid: 'uji' });
  const body = b64({ email, iss: 'https://uji.cloudflareaccess.com', aud: ['admin-adstudio'], nbf: sec - 10, exp: sec + 60, ...changes });
  return `${head}.${body}.${sign('RSA-SHA256', Buffer.from(`${head}.${body}`), privateKey).toString('base64url')}`;
}
const request = value => new Request('https://example.com/admin/', { headers: value ? { 'Cf-Access-Jwt-Assertion': value } : {} });
for (const email of ['rofiqm1993@gmail.com', 'adurrofiq34@gmail.com']) {
  assert.equal(await verifyAdmin(request(token(email)), env, certs, now), email);
}
for (const value of [null, token('pembeli@example.com'), token('rofiqm1993@gmail.com', { aud: ['studio'] }), token('rofiqm1993@gmail.com', { exp: sec - 1 }), token('rofiqm1993@gmail.com', { iss: 'https://palsu.cloudflareaccess.com' })]) {
  assert.equal(await verifyAdmin(request(value), env, certs, now), null);
}
const tampered = token('rofiqm1993@gmail.com').split('.');
tampered[1] = Buffer.from(JSON.stringify({ email: 'adurrofiq34@gmail.com' })).toString('base64url');
assert.equal(await verifyAdmin(request(tampered.join('.')), env, certs, now), null);
assert.equal((await onRequest({ request: request(), env, data: {}, next: () => { throw Error('Tidak boleh diteruskan'); } })).status, 403);
assert.equal((await onRequest({ request: request(), env: {}, data: {}, next: () => { throw Error('Tidak boleh diteruskan'); } })).status, 503);
console.log('Pemeriksaan akses admin lulus.');
