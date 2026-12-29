import { createBot } from './bot.js';
import { createServer } from './server.js';
import { createFileStorage } from './storage.js';

const botToken = process.env.BOT_TOKEN;
const appUrl = process.env.APP_URL ?? '';
const port = Number(process.env.PORT ?? 3000);
const dataFile = process.env.DATA_FILE ?? './data/users.json';

if (!botToken) {
  console.error('BOT_TOKEN is required');
  process.exit(1);
}

const storage = createFileStorage(dataFile);
const server = createServer({ storage, botToken });
server.listen(port, () => {
  console.log(`LinguaBot Mini App server listening on port ${port}`);
});

createBot({ token: botToken, appUrl }).start({
  onStart: () => console.log('LinguaBot polling started'),
});
