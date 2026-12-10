import { describe, it, expect } from 'vitest';
import {
  serializeNetscapeCookies,
  hasValidInstagramSession,
  type NetscapeCookieInput,
} from '../src/main/auth-cookies';

describe('Instagram cookie serialization', () => {
  it('exports only instagram.com cookies in valid Netscape HTTP Cookie File format', () => {
    const cookies: NetscapeCookieInput[] = [
      {
        domain: '.instagram.com',
        path: '/',
        secure: true,
        expirationDate: 1900000000.5,
        name: 'sessionid',
        value: '12345%3Aabc',
      },
      {
        domain: 'www.instagram.com',
        path: '/',
        secure: true,
        expirationDate: undefined,
        name: 'csrftoken',
        value: 'csrf-val',
      },
      {
        domain: '.google.com',
        path: '/',
        secure: true,
        expirationDate: 1900000000,
        name: 'SID',
        value: 'should-not-export',
      },
    ];

    const text = serializeNetscapeCookies(cookies);
    expect(text).toContain('# Netscape HTTP Cookie File');
    expect(text).toContain('.instagram.com\tTRUE\t/\tTRUE\t1900000000\tsessionid\t12345%3Aabc');
    expect(text).toContain('www.instagram.com\tFALSE\t/\tTRUE\t0\tcsrftoken\tcsrf-val');
    expect(text).not.toContain('google.com');
    expect(text).not.toContain('should-not-export');
  });

  it('detects whether a valid Instagram sessionid cookie is present', () => {
    expect(
      hasValidInstagramSession([
        { domain: '.instagram.com', path: '/', secure: true, name: 'sessionid', value: 'abc' },
      ])
    ).toBe(true);

    expect(
      hasValidInstagramSession([
        { domain: '.instagram.com', path: '/', secure: true, name: 'csrftoken', value: 'only-csrf' },
      ])
    ).toBe(false);

    expect(
      hasValidInstagramSession([
        { domain: '.evil.com', path: '/', secure: true, name: 'sessionid', value: 'spoof' },
      ])
    ).toBe(false);
  });
});
