import { io } from 'socket.io-client';

const token = process.env.TEST_TOKEN;

if (!token) {
  throw new Error('Не задано TEST_TOKEN');
}

const socket = io('http://localhost:3000', {
  auth: { token },
  transports: ['websocket']
});

socket.on('connect', () => {
  console.log('Socket connected:', socket.id);
  console.log('Очікування notification:new...');
});

socket.on('notification:new', notification => {
  console.log('Отримано сповіщення через Socket.IO:');
  console.log(JSON.stringify(notification, null, 2));
  socket.disconnect();
  process.exit(0);
});

socket.on('connect_error', error => {
  console.error('Connection error:', error.message);
  process.exit(1);
});

setTimeout(() => {
  console.error('Час очікування вичерпано');
  socket.disconnect();
  process.exit(1);
}, 30000);