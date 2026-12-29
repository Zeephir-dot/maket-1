import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import test from 'node:test';
import { validateInitData } from '../src/telegram.js';

const TOKEN = '123456:test-token';

function signInitData(fields, botToken = TOKEN) {
  const params = new URLSearchParams(fields);
  const dataCheckString = [...params.entries()]
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([key, value]) => `${key}=${value}`)
    .join('\n');
  const secret = crypto.createHmac('sha256', 'WebAppData').update(botToken).digest();
  const hash = crypto.createHmac('sha256', secret).update(dataCheckString).digest('hex');
  params.set('hash', hash);
  return params.toString();
}

test('валидные initData распознают пользователя', () => {
  const initData = signInitData({
    auth_date: '1700000000',
    user: JSON.stringify({ id: 42, first_name: 'Test' }),
  });
  const user = validateInitData(initData, TOKEN);
  assert.equal(user.id, 42);
  assert.equal(user.first_name, 'Test');
});

test('поддельная подпись отклоняется', () => {
  const initData = signInitData({ user: JSON.stringify({ id: 42 }) });
  const tampered = initData.replace(/hash=.*$/, 'hash=deadbeef');
  assert.equal(validateInitData(tampered, TOKEN), null);
});

test('данные, подписанные другим токеном, отклоняются', () => {
  const initData = signInitData({ user: JSON.stringify({ id: 42 }) }, 'other-token');
  assert.equal(validateInitData(initData, TOKEN), null);
});

test('пустые и битые данные отклоняются', () => {
  assert.equal(validateInitData(undefined, TOKEN), null);
  assert.equal(validateInitData('', TOKEN), null);
  assert.equal(validateInitData('user=%7B%7D', TOKEN), null);
  assert.equal(validateInitData(signInitData({ auth_date: '1' }), TOKEN), null);
});
