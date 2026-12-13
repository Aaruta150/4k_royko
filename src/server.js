import app from './app.js';
import { prisma } from './db.js';

const port = Number(process.env.PORT || 3000);

async function start() {
  if (!process.env.DATABASE_URL) throw new Error('Не задано DATABASE_URL у файлі .env');
  if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) throw new Error('JWT_SECRET має містити щонайменше 32 символи');
  if (!process.env.REFRESH_TOKEN_SECRET || process.env.REFRESH_TOKEN_SECRET.length < 32) throw new Error('REFRESH_TOKEN_SECRET має містити щонайменше 32 символи');
  await prisma.$connect();
  const server = app.listen(port, () => {
    process.stdout.write(`TaskFlow API запущено: http://localhost:${port}\nДокументація: http://localhost:${port}/api/docs\n`);
  });
  const shutdown = async () => {
    server.close(async () => {
      await prisma.$disconnect();
      process.exit(0);
    });
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

start().catch(async error => {
  process.stderr.write(`${error.message}\n`);
  await prisma.$disconnect();
  process.exit(1);
});
