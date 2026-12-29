import { Bot } from 'grammy';

export function createBot({ token, appUrl }) {
  const bot = new Bot(token);
  const openApp = appUrl
    ? {
        reply_markup: {
          inline_keyboard: [[{ text: '📚 Открыть приложение', web_app: { url: appUrl } }]],
        },
      }
    : {};
  bot.command('start', (ctx) =>
    ctx.reply(
      'Привет! Я LinguaBot — тренажёр английского языка 🇬🇧\nУроки и упражнения находятся в мини-приложении.',
      openApp,
    ),
  );
  bot.command('help', (ctx) =>
    ctx.reply('Нажмите /start, чтобы открыть мини-приложение и выбрать урок.'),
  );
  return bot;
}
