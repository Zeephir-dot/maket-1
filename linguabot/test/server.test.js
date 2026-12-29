import assert from 'node:assert/strict';
import test from 'node:test';
import { createServer } from '../src/server.js';
import { createMemoryStorage } from '../src/storage.js';

async function withServer(options, fn) {
  const server = createServer({ storage: createMemoryStorage(), ...options });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    await fn(base);
  } finally {
    server.close();
  }
}

function post(base, path, body, headers = {}) {
  return fetch(`${base}${path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...headers },
    body: JSON.stringify(body),
  });
}

test('GET / отдаёт Mini App', async () => {
  await withServer({}, async (base) => {
    const response = await fetch(`${base}/`);
    assert.equal(response.status, 200);
    assert.match(response.headers.get('content-type'), /text\/html/);
    assert.match(await response.text(), /LinguaBot/);
  });
});

test('GET /api/course возвращает юниты и уроки', async () => {
  await withServer({}, async (base) => {
    const response = await fetch(`${base}/api/course`, { headers: { 'x-user-id': 'u1' } });
    assert.equal(response.status, 200);
    const data = await response.json();
    assert.equal(data.units.length, 2);
    assert.equal(data.passRatio, 0.6);
  });
});

test('GET /api/lesson/:id не содержит ответы', async () => {
  await withServer({}, async (base) => {
    const response = await fetch(`${base}/api/lesson/greetings`, { headers: { 'x-user-id': 'u1' } });
    assert.equal(response.status, 200);
    const lesson = await response.json();
    assert.equal(lesson.exercises.length, 5);
    for (const exercise of lesson.exercises) {
      assert.equal('answer' in exercise, false);
      assert.equal('answers' in exercise, false);
    }
    const missing = await fetch(`${base}/api/lesson/missing`, { headers: { 'x-user-id': 'u1' } });
    assert.equal(missing.status, 404);
  });
});

test('POST /api/answer проверяет вариант выбора', async () => {
  await withServer({}, async (base) => {
    const okResponse = await post(base, '/api/answer', {
      lessonId: 'greetings',
      exerciseId: 'greetings-1',
      response: 0,
    });
    const ok = await okResponse.json();
    assert.equal(ok.correct, true);
    assert.equal(ok.correctAnswer, 'Hello');

    const badResponse = await post(base, '/api/answer', {
      lessonId: 'greetings',
      exerciseId: 'greetings-1',
      response: 2,
    });
    const bad = await badResponse.json();
    assert.equal(bad.correct, false);
    assert.equal(bad.correctAnswer, 'Hello');

    const missing = await post(base, '/api/answer', {
      lessonId: 'greetings',
      exerciseId: 'nope',
      response: 0,
    });
    assert.equal(missing.status, 404);
  });
});

test('POST /api/answer нормализует перевод', async () => {
  await withServer({}, async (base) => {
    const response = await post(base, '/api/answer', {
      lessonId: 'food',
      exerciseId: 'food-5',
      response: 'tea, please!',
    });
    const data = await response.json();
    assert.equal(data.correct, true);
  });
});

test('урок засчитывается при результатe не ниже 60%', async () => {
  await withServer({}, async (base) => {
    const headers = { 'x-user-id': 'u1' };
    const failed = await (await post(base, '/api/lesson/greetings/complete', { score: 2 }, headers)).json();
    assert.equal(failed.result.completed, false);
    assert.equal(failed.result.bestScore, 2);

    const passed = await (await post(base, '/api/lesson/greetings/complete', { score: 3 }, headers)).json();
    assert.equal(passed.result.completed, true);
    assert.equal(passed.result.bestScore, 3);

    const me = await (await fetch(`${base}/api/me`, { headers })).json();
    assert.equal(me.userId, 'u1');
    assert.equal(me.lessons.greetings.completed, true);
    assert.equal(me.lessons.greetings.bestScore, 3);
  });
});

test('score clamped к числу упражнений урока', async () => {
  await withServer({}, async (base) => {
    const response = await post(base, '/api/lesson/greetings/complete', { score: 999 }, { 'x-user-id': 'u2' });
    const data = await response.json();
    assert.equal(data.result.bestScore, 5);
    assert.equal(data.result.total, 5);
  });
});

test('в боевом режиме без initData отвечает 401', async () => {
  await withServer({ botToken: '123456:secret' }, async (base) => {
    const response = await fetch(`${base}/api/course`);
    assert.equal(response.status, 401);
  });
});
