import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkExercise } from './checker.js';
import { findLesson, getCourse, listLessons, publicLesson } from './course.js';
import { validateInitData } from './telegram.js';

const PUBLIC_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'public');

export const PASS_RATIO = 0.6;

const STATIC_FILES = {
  '/': ['index.html', 'text/html; charset=utf-8'],
  '/index.html': ['index.html', 'text/html; charset=utf-8'],
  '/app.js': ['app.js', 'text/javascript; charset=utf-8'],
  '/styles.css': ['styles.css', 'text/css; charset=utf-8'],
};

function sendJson(res, status, data) {
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(data));
}

function readJson(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 1e6) reject(new Error('Body too large'));
    });
    req.on('end', () => {
      try {
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        reject(new Error('Invalid JSON'));
      }
    });
    req.on('error', reject);
  });
}

function authenticate(req, botToken) {
  if (botToken) {
    const user = validateInitData(req.headers['x-telegram-init-data'], botToken);
    return user ? { userId: String(user.id) } : null;
  }
  return { userId: String(req.headers['x-user-id'] ?? 'dev-user') };
}

async function handleApi(req, res, url, options) {
  const { storage, course, botToken } = options;
  const auth = authenticate(req, botToken);
  if (!auth) return sendJson(res, 401, { error: 'Unauthorized' });

  if (req.method === 'GET' && url.pathname === '/api/course') {
    return sendJson(res, 200, { units: listLessons(course), passRatio: PASS_RATIO });
  }

  if (req.method === 'GET' && url.pathname === '/api/me') {
    const user = storage.getUser(auth.userId);
    return sendJson(res, 200, { userId: auth.userId, lessons: user?.lessons ?? {} });
  }

  if (req.method === 'GET') {
    const lessonMatch = url.pathname.match(/^\/api\/lesson\/([\w-]+)$/);
    if (lessonMatch) {
      const found = findLesson(course, lessonMatch[1]);
      if (!found) return sendJson(res, 404, { error: 'Lesson not found' });
      return sendJson(res, 200, publicLesson(found.lesson));
    }
  }

  if (req.method === 'POST') {
    const completeMatch = url.pathname.match(/^\/api\/lesson\/([\w-]+)\/complete$/);
    if (completeMatch) {
      const found = findLesson(course, completeMatch[1]);
      if (!found) return sendJson(res, 404, { error: 'Lesson not found' });
      const body = await readJson(req).catch(() => null);
      if (!body) return sendJson(res, 400, { error: 'Invalid JSON' });
      const total = found.lesson.exercises.length;
      const score = Math.max(0, Math.min(total, Number(body.score) || 0));
      const user = storage.getUser(auth.userId) ?? { userId: auth.userId, lessons: {} };
      const prev = user.lessons[found.lesson.id] ?? {};
      user.lessons[found.lesson.id] = {
        bestScore: Math.max(prev.bestScore ?? 0, score),
        total,
        completed: Boolean(prev.completed) || score / total >= PASS_RATIO,
        updatedAt: new Date().toISOString(),
      };
      storage.saveUser(auth.userId, user);
      return sendJson(res, 200, { ok: true, result: user.lessons[found.lesson.id] });
    }

    if (url.pathname === '/api/answer') {
      const body = await readJson(req).catch(() => null);
      if (!body) return sendJson(res, 400, { error: 'Invalid JSON' });
      const found = findLesson(course, body.lessonId);
      const exercise = found?.lesson.exercises.find((item) => item.id === body.exerciseId);
      if (!exercise) return sendJson(res, 404, { error: 'Exercise not found' });
      return sendJson(res, 200, checkExercise(exercise, body.response));
    }
  }

  return sendJson(res, 404, { error: 'Not found' });
}

export function createServer(options) {
  const fullOptions = { course: getCourse(), ...options };
  return http.createServer((req, res) => {
    const url = new URL(req.url, 'http://localhost');
    if (url.pathname.startsWith('/api/')) {
      handleApi(req, res, url, fullOptions).catch(() => sendJson(res, 500, { error: 'Internal error' }));
      return;
    }
    if (req.method === 'GET' && STATIC_FILES[url.pathname]) {
      const [file, contentType] = STATIC_FILES[url.pathname];
      res.writeHead(200, { 'content-type': contentType });
      fs.createReadStream(path.join(PUBLIC_DIR, file)).pipe(res);
      return;
    }
    sendJson(res, 404, { error: 'Not found' });
  });
}
