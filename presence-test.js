import { io } from 'socket.io-client';
import { createInterface } from 'node:readline/promises';
import redis from './src/config/redis.js';

const terminal = createInterface({
  input: process.stdin,
  output: process.stdout
});

const token = (await terminal.question('Access token testadmin: ')).trim();
terminal.close();

if (!token) {
  console.error('Access token не введено');
  process.exit(1);
}

const userId = 10;
const presenceKey = `presence:user:${userId}`;

let clientA;
let clientB;

function delay(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

function connectClient(url) {
  return new Promise((resolve, reject) => {
    const client = io(url, {
      auth: { token },
      transports: ['websocket'],
      reconnection: false,
      timeout: 5000
    });

    client.once('connect', () => resolve(client));
    client.once('connect_error', reject);
  });
}

async function getConnectionCount() {
  return redis.zcard(presenceKey);
}

try {
  clientA = await connectClient('http://localhost:3000');
  console.log('Client A connected to server 3000');

  await delay(500);

  let count = await getConnectionCount();
  console.log('Active connections after A:', count);

  if (count !== 1) {
    throw new Error('Expected one active connection');
  }

  clientB = await connectClient('http://localhost:3001');
  console.log('Client B connected to server 3001');

  await delay(500);

  count = await getConnectionCount();
  console.log('Active connections after B:', count);

  if (count !== 2) {
    throw new Error('Expected two active connections');
  }

  clientA.disconnect();
  clientA = undefined;

  await delay(500);

  count = await getConnectionCount();
  console.log('Active connections after disconnecting A:', count);

  if (count !== 1) {
    throw new Error('User should remain online with one active connection');
  }

  clientB.disconnect();
  clientB = undefined;

  await delay(500);

  count = await getConnectionCount();
  console.log('Active connections after disconnecting B:', count);

  if (count !== 0) {
    throw new Error('User should be offline after the last disconnect');
  }

  console.log('All presence tests passed');
} catch (error) {
  console.error('Presence test failed:', error.message);
  process.exitCode = 1;
} finally {
  clientA?.disconnect();
  clientB?.disconnect();

  await redis.quit().catch(() => {});
}
