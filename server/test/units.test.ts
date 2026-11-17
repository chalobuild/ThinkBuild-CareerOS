import { describe, expect, it } from 'vitest';
import { hashPassword, hashToken, signAccessToken, verifyAccessToken, verifyPassword } from '../src/utils/crypto';
import { cache } from '../src/services/cache';
import { sniffMime } from '../src/services/textExtract';
import { pageMeta, paginate } from '../src/utils/pagination';

describe('crypto', () => {
  it('hashes and verifies passwords', async () => {
    const h = await hashPassword('Secret123');
    expect(h).not.toContain('Secret123');
    expect(await verifyPassword('Secret123', h)).toBe(true);
    expect(await verifyPassword('wrong', h)).toBe(false);
  });
  it('round-trips access tokens', () => {
    const t = signAccessToken({ sub: 'u1', role: 'TPO', collegeId: 'c1' });
    expect(verifyAccessToken(t)).toMatchObject({ sub: 'u1', role: 'TPO', collegeId: 'c1' });
  });
  it('hashes refresh tokens deterministically', () => {
    expect(hashToken('a')).toBe(hashToken('a'));
    expect(hashToken('a')).not.toBe(hashToken('b'));
  });
});

describe('cache', () => {
  it('computes once and serves from cache', async () => {
    let n = 0;
    const f = () => cache.wrap('k1', 10, async () => ++n);
    expect(await f()).toBe(1);
    expect(await f()).toBe(1);
    await cache.del('k1');
    expect(await f()).toBe(2);
  });
});

describe('file sniffing', () => {
  it('detects PDF and DOCX signatures and rejects others', () => {
    expect(sniffMime(Buffer.from('%PDF-1.7'))).toBe('application/pdf');
    expect(sniffMime(Buffer.from([0x50, 0x4b, 3, 4]))).toContain('wordprocessingml');
    expect(sniffMime(Buffer.from('MZ'))).toBeNull();
  });
});

describe('pagination', () => {
  it('computes skip/take and meta', () => {
    expect(paginate(3, 20)).toEqual({ skip: 40, take: 20 });
    expect(pageMeta(1, 20, 41).totalPages).toBe(3);
    expect(pageMeta(1, 20, 0).totalPages).toBe(1);
  });
});
