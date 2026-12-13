import { hashPassword } from '../src/utils/password.js';
import prisma from '../src/config/database.js';

async function main() {
  const name = process.env.ADMIN_NAME || 'TaskFlow Admin';
  const email = (process.env.ADMIN_EMAIL || 'admin@taskflow.local').toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  if (!password || password.length < 8) throw new Error('ADMIN_PASSWORD має містити щонайменше 8 символів');
  const hashedPassword = await hashPassword(password);
  const admin = await prisma.user.upsert({
    where: { email },
    update: { name, password: hashedPassword, role: 'ADMIN' },
    create: { name, email, password: hashedPassword, role: 'ADMIN' },
    select: { id: true, name: true, email: true, role: true }
  });
  const permissions = [
    ['projects.read', 'Перегляд проєктів'], ['projects.write', 'Створення та редагування проєктів'],
    ['tasks.read', 'Перегляд завдань'], ['tasks.write', 'Створення та редагування завдань'],
    ['files.manage', 'Керування файлами'], ['users.manage', 'Керування користувачами']
  ];
  for (const [key, description] of permissions) {
    await prisma.permission.upsert({ where: { key }, update: { description }, create: { key, description } });
  }
  process.stdout.write(`Адміністратора створено або оновлено: ${admin.email}\n`);
}

main().catch(error => {
  process.stderr.write(`${error.message}\n`);
  process.exitCode = 1;
}).finally(async () => prisma.$disconnect());
