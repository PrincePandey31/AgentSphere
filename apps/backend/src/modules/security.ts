import { createHmac, createHash, randomBytes, timingSafeEqual, scrypt, createCipheriv, createDecipheriv } from 'node:crypto';
import { promisify } from 'node:util';
const derive = promisify(scrypt);
export const digest = (value: string) => createHash('sha256').update(value).digest('hex');
export const randomToken = () => randomBytes(32).toString('base64url');
export const uuid = (value: unknown): value is string => typeof value === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
export async function hashPassword(password: string) {
  const salt = randomBytes(16).toString('hex');
  const key = await derive(password, salt, 64) as Buffer;
  return `scrypt:${salt}:${key.toString('hex')}`;
}
export async function verifyPassword(password: string, hash: string | null) {
  const parts = (hash || '').split(':');
  const valid = parts.length === 3 && parts[0] === 'scrypt' && /^[a-f0-9]{32}$/.test(parts[1]) && /^[a-f0-9]{128}$/.test(parts[2]);
  const actual = await derive(password, valid ? parts[1] : '00000000000000000000000000000000', 64) as Buffer;
  return valid && timingSafeEqual(actual, Buffer.from(parts[2], 'hex'));
}
const header = Buffer.from(JSON.stringify({alg:'HS256',typ:'JWT'})).toString('base64url');
export type Claims = { sub: string; tid: string; sid: string; iat: number; exp: number; iss: 'agentsphere'; aud: 'agentsphere-api' };
export function signAccess(key: string, identity: Pick<Claims,'sub'|'tid'|'sid'>, now = Math.floor(Date.now()/1000)) {
  const payload = Buffer.from(JSON.stringify({...identity,iat:now,exp:now+900,iss:'agentsphere',aud:'agentsphere-api'})).toString('base64url');
  const input = `${header}.${payload}`;
  return `${input}.${createHmac('sha256', key).update(input).digest('base64url')}`;
}
export function verifyAccess(key: string, token: string, now = Math.floor(Date.now()/1000)): Claims | null {
  try {
    if (token.length > 2048) return null;
    const parts = token.split('.');
    if (parts.length !== 3 || parts[0] !== header || !parts.every(p=>/^[A-Za-z0-9_-]+$/.test(p))) return null;
    const expected = createHmac('sha256',key).update(`${parts[0]}.${parts[1]}`).digest();
    const actual = Buffer.from(parts[2],'base64url');
    if (actual.length !== expected.length || !timingSafeEqual(actual,expected)) return null;
    const c = JSON.parse(Buffer.from(parts[1],'base64url').toString('utf8')) as Claims;
    if (!uuid(c.sub)||!uuid(c.tid)||!uuid(c.sid)||c.iss!=='agentsphere'||c.aud!=='agentsphere-api'||!Number.isInteger(c.iat)||!Number.isInteger(c.exp)||c.exp<=now||c.iat>now+5||c.exp-c.iat!==900) return null;
    return c;
  } catch { return null; }
}
export function seal(key: string, plaintext: string, context: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', Buffer.from(key,'hex'),iv);
  cipher.setAAD(Buffer.from(context));
  const data = Buffer.concat([cipher.update(plaintext,'utf8'),cipher.final()]);
  return [iv,cipher.getAuthTag(),data].map(x=>x.toString('base64url')).join('.');
}
export function openSecret(key: string, value: string, context: string) {
  const [iv,tag,data] = value.split('.').map(x=>Buffer.from(x,'base64url'));
  const decipher = createDecipheriv('aes-256-gcm',Buffer.from(key,'hex'),iv);
  decipher.setAAD(Buffer.from(context)); decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(data),decipher.final()]).toString('utf8');
}
