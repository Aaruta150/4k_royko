import { createServer } from 'node:http';
import { Server } from 'socket.io';
import { io as createClient } from 'socket.io-client';
import { createAdapter } from '@socket.io/redis-adapter';
import redis from './src/config/redis.js';

const PORT_A = 3100;
const PORT_B = 3101;
const ROOM = 'redis-adapter-test-room';

let serverA;
let serverB;
let client;
let redisClients = [];

function createRedisPair() {
  const pub = redis.duplicate();
  const sub = redis.duplicate();

  redisClients.push(pub, sub);

  return { pub, sub };
}

async function closeServer(server) {
  if (!server) return;

  await new Promise(resolve => {
    server.close(() => resolve());
  });
}

async function main() {
  const pairA = createRedisPair();
  const pairB = createRedisPair();

  await Promise.all([
    pairA.pub.ping(),
    pairA.sub.ping(),
    pairB.pub.ping(),
    pairB.sub.ping()
  ]);

  serverA = new Server(createServer(), {
    transports: ['websocket']
  });

  serverB = new Server(createServer(), {
    transports: ['websocket']
  });

  serverA.adapter(createAdapter(pairA.pub, pairA.sub));
  serverB.adapter(createAdapter(pairB.pub, pairB.sub));

  serverA.on('connection', socket => {
    socket.on('test:join', async acknowledge => {
      await socket.join(ROOM);
      acknowledge({ success: true });
    });
  });

  await Promise.all([
    new Promise(resolve => serverA.httpServer.listen(PORT_A, resolve)),
    new Promise(resolve => serverB.httpServer.listen(PORT_B, resolve))
  ]);

  console.log(`Test server A: http://localhost:${PORT_A}`);
  console.log(`Test server B: http://localhost:${PORT_B}`);

  client = createClient(`http://localhost:${PORT_A}`, {
    transports: ['websocket'],
    reconnection: false,
    timeout: 5000
  });

  await new Promise((resolve, reject) => {
    client.once('connect', resolve);
    client.once('connect_error', reject);
  });

  console.log('Client connected to server A');

  const joinResult = await new Promise((resolve, reject) => {
    const timeout = setTimeout(
      () => reject(new Error('Timeout while joining room')),
      5000
    );

    client.emit('test:join', result => {
      clearTimeout(timeout);
      resolve(result);
    });
  });

  if (!joinResult?.success) {
    throw new Error('Failed to join test room');
  }

  console.log('Client joined room:', ROOM);

  const receivedEvent = new Promise((resolve, reject) => {
    const timeout = setTimeout(
      () => reject(new Error('Cross-server event was not received')),
      5000
    );

    client.once('adapter:test', data => {
      clearTimeout(timeout);
      resolve(data);
    });
  });

  serverB.to(ROOM).emit('adapter:test', {
    message: 'Redis Adapter cross-server test passed',
    source: 'server B'
  });

  const result = await receivedEvent;

  console.log('Event received by client:', result);

  if (result.source !== 'server B') {
    throw new Error('Unexpected event source');
  }

  console.log('Redis Adapter cross-server test passed');
}

try {
  await main();
} catch (error) {
  console.error('Redis Adapter test failed:', error.message);
  process.exitCode = 1;
} finally {
  client?.disconnect();

  await Promise.all([
    closeServer(serverA?.httpServer),
    closeServer(serverB?.httpServer)
  ]);

  await Promise.all(
    redisClients.map(async redisClient => {
      if (redisClient.status !== 'end') {
        await redisClient.quit().catch(() => {});
      }
    })
  );
}
