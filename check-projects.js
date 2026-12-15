import prisma from './src/config/database.js';

try {
  const projects = await prisma.project.findMany({
    select: {
      id: true,
      name: true,
      createdById: true,
      members: {
        select: {
          userId: true,
          role: true
        }
      }
    }
  });

  console.log(JSON.stringify(projects, null, 2));
} finally {
  await prisma.$disconnect();
}
