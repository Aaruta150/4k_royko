import { io } from 'socket.io-client';
import prisma from './src/config/database.js';
import { createInterface } from 'node:readline/promises';

const terminal = createInterface({
  input: process.stdin,
  output: process.stdout
});

const token = (await terminal.question('Access token: ')).trim();
terminal.close();

if (!token) {
  console.error('Access token не введено');
  process.exit(1);
}

const marker = `recovery-test-${Date.now()}`;

let client;
let testEventId;

function recoverEvents(lastEventId) {
  return new Promise((resolve, reject) => {
    client.timeout(10000).emit(
      'events:recover',
      { lastEventId },
      (error, response) => {
        if (error) return reject(error);
        resolve(response);
      }
    );
  });
}

try {
  const latest = await prisma.realtimeEvent.findFirst({
    orderBy: { id: 'desc' },
    select: { id: true }
  });

  const cursor = latest?.id.toString() ?? '0';

  client = io('http://localhost:3000', {
    auth: { token },
    transports: ['websocket'],
    reconnection: false,
    timeout: 5000
  });

  const userId = await new Promise((resolve, reject) => {
    client.once('connection:ready', data => resolve(data.userId));
    client.once('connect_error', reject);
    setTimeout(() => reject(new Error('Connection timeout')), 7000);
  });

  console.log('WebSocket connected. User ID:', userId);
  console.log('Initial cursor:', cursor);

  const created = await prisma.realtimeEvent.create({
    data: {
      room: `user:${userId}`,
      event: 'test:recovery',
      payload: { marker }
    },
    select: { id: true }
  });

  testEventId = created.id;

  console.log('Test event created:', testEventId.toString());

  const response = await recoverEvents(cursor);

  if (!response?.success) {
    throw new Error(response?.message || 'Recovery request failed');
  }

  const found = response.events.find(
    event => event.payload?.marker === marker
  );

  if (!found) {
    throw new Error('Test event was not recovered');
  }

  if (found.id !== testEventId.toString()) {
    throw new Error('Recovered event ID does not match');
  }

  console.log('Recovered event:', found);
  console.log('Has more events:', response.hasMore);
  console.log('Event recovery test passed');
} catch (error) {
  console.error('Recovery test failed:', error.message);
  process.exitCode = 1;
} finally {
  client?.disconnect();

  if (testEventId) {
    await prisma.realtimeEvent.deleteMany({
      where: { id: testEventId }
    }).catch(() => {});
  }

  await prisma.$disconnect();
}
