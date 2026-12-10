import test, { afterEach, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { api, request, ApiRequestError, getStoredToken, setStoredAuth } from './client.ts';

const originalFetch = globalThis.fetch;
const storage = new Map<string, string>();
let events: Event[] = [];
beforeEach(() => {
  storage.clear();
  events = [];
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
    getItem: (key: string) => storage.get(key) ?? null,
    setItem: (key: string, value: string) => storage.set(key, value),
    removeItem: (key: string) => storage.delete(key),
  }});
  Object.defineProperty(globalThis, 'window', { configurable: true, value: {
    dispatchEvent: (event: Event) => { events.push(event); return true; },
  }});
  setStoredAuth('fixture-token', { id: 'fixture', fullName: 'Fixture', email: 'fixture@example.invalid', phone: null, role: 'admin', avatarUrl: null });
});
afterEach(() => { globalThis.fetch = originalFetch; });

test('multipart admin errors retain field validation and revoke an expired session', async () => {
  globalThis.fetch = async (_url, options) => {
    const headers = new Headers(options?.headers);
    assert.equal(headers.has('content-type'), false);
    assert.equal(headers.get('authorization'), 'Bearer fixture-token');
    assert.ok(options?.body instanceof FormData);
    return Response.json({ message: { errors: { email: 'Email đã tồn tại' } } }, { status: 400 });
  };
  await assert.rejects(api.createDoctor({ email: 'fixture@example.invalid', password: 'Fixture123!', fullName: 'Fixture' }),
    (e: unknown) => e instanceof ApiRequestError && e.fieldErrors?.email === 'Email đã tồn tại');
  assert.equal(getStoredToken(), 'fixture-token');
  globalThis.fetch = async () => Response.json({ message: 'Phiên đã hết hạn' }, { status: 401 });
  await assert.rejects(api.upsertAdminAd({ title: 'Fixture' } as never), ApiRequestError);
  assert.equal(getStoredToken(), null);
  assert.equal(events.length, 1);
});

test('avatar upload uses browser multipart boundary and structured API errors', async () => {
  globalThis.fetch = async (_url, options) => {
    assert.equal(new Headers(options?.headers).has('content-type'), false);
    return Response.json({ message: 'Ảnh không hợp lệ' }, { status: 400 });
  };
  await assert.rejects(api.updateMyAvatar(new File(['fixture'], 'avatar.png', { type: 'image/png' })),
    (e: unknown) => e instanceof ApiRequestError && e.message === 'Ảnh không hợp lệ');
});

test('an old request cannot clear a newly signed-in session', async () => {
  globalThis.fetch = async () => {
    setStoredAuth('new-session', { id: 'other', fullName: 'Other', email: 'other@example.invalid', phone: null, avatarUrl: null });
    return Response.json({ message: 'Expired old token' }, { status: 401 });
  };
  await assert.rejects(request('/fixture'), ApiRequestError);
  assert.equal(getStoredToken(), 'new-session');
  assert.equal(events.length, 0);
});

test('JSON requests preserve Headers options and surface ordinary errors', async () => {
  globalThis.fetch = async (_url, options) => {
    assert.equal(new Headers(options?.headers).get('x-fixture'), 'retained');
    assert.equal(new Headers(options?.headers).get('content-type'), 'application/json');
    return Response.json({ message: ['Lỗi một', 'Lỗi hai'] }, { status: 409 });
  };
  await assert.rejects(request('/fixture', { headers: new Headers({ 'x-fixture': 'retained' }) }),
    (e: unknown) => e instanceof ApiRequestError && e.statusCode === 409 && e.message === 'Lỗi một; Lỗi hai');
});
