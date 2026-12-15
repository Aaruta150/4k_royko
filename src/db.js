import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from './generated/prisma/client.ts';

const connectionString =
  process.env.DATABASE_URL_TEST || process.env.DATABASE_URL;

if (!connectionString) {
  throw new Error('Не задано DATABASE_URL або DATABASE_URL_TEST');
}

const poolMax = Number(process.env.DB_POOL_MAX || 10);
const connectionTimeoutMillis = Number(
  process.env.DB_CONNECTION_TIMEOUT || 5000
);
const idleTimeoutMillis = Number(
  process.env.DB_IDLE_TIMEOUT || 30000
);

if (
  !Number.isInteger(poolMax) ||
  poolMax < 1 ||
  !Number.isInteger(connectionTimeoutMillis) ||
  connectionTimeoutMillis < 1 ||
  !Number.isInteger(idleTimeoutMillis) ||
  idleTimeoutMillis < 1
) {
  throw new Error('Некоректні параметри пулу PostgreSQL');
}

const adapter = new PrismaPg({
  connectionString,
  max: poolMax,
  connectionTimeoutMillis,
  idleTimeoutMillis
});

export const prisma = new PrismaClient({ adapter });
