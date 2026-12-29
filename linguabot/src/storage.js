import fs from 'node:fs';
import path from 'node:path';

export function createMemoryStorage() {
  const users = new Map();
  return {
    getUser(id) {
      return users.get(String(id)) ?? null;
    },
    saveUser(id, data) {
      users.set(String(id), data);
    },
  };
}

export function createFileStorage(file) {
  const load = () => {
    try {
      return JSON.parse(fs.readFileSync(file, 'utf8'));
    } catch {
      return {};
    }
  };
  return {
    getUser(id) {
      return load()[String(id)] ?? null;
    },
    saveUser(id, data) {
      const all = load();
      all[String(id)] = data;
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, JSON.stringify(all, null, 2));
    },
  };
}
