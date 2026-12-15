import { io } from 'socket.io-client';
import redis from './src/config/redis.js';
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

let client;

function emitWithAcknowledgement(event, payload) {
  return new Promise((resolve, reject) => {
    client.timeout(5000).emit(event, payload, (error, response) => {
      if (error) return reject(error);
      resolve(response);
    });
  });
}

try {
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

  console.log('Connected. User ID:', userId);

  await redis.del(`socket-rate-limit:${userId}:project:join`);

  let successfulChecks = 0;
  let blockedRequests = 0;

  for (let i = 1; i <= 11; i++) {
    const response = await emitWithAcknowledgement(
      'project:join',
      { projectId: -1 }
    );

    if (i <= 10) {
      if (response.code !== 'INVALID_PROJECT_ID') {
        throw new Error(`Unexpected response on request ${i}: ${response.code}`);
      }

      successfulChecks++;
    } else {
      if (response.code !== 'RATE_LIMIT_EXCEEDED') {
        throw new Error(`Request 11 was not rate limited: ${response.code}`);
      }

      blockedRequests++;
      console.log('Rate limit response:', response);
    }
  }

  if (successfulChecks !== 10 || blockedRequests !== 1) {
    throw new Error('Rate limit test failed');
  }

  console.log('Requests processed before limit:', successfulChecks);
  console.log('Requests blocked:', blockedRequests);
  console.log('Rate limit test passed');
} catch (error) {
  console.error('Rate limit test failed:', error.message);
  process.exitCode = 1;
} finally {
  client?.disconnect();
  await redis.quit().catch(() => {});
}
