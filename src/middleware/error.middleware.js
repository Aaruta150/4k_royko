import { Prisma } from '../generated/prisma/client.ts';

export default function errorHandler(error, req, res, next) {
  if (res.headersSent) return next(error);
  let status = Number(error.status) || 500;
  let message = error.message || 'Внутрішня помилка сервера';
  if (error.name === 'MulterError') {
    status = error.code === 'LIMIT_FILE_SIZE' ? 413 : 400;
    message = error.code === 'LIMIT_FILE_SIZE' ? 'Файл перевищує допустимий розмір' : 'Помилка завантаження файлу';
  } else if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === 'P2002') { status = 409; message = 'Запис із такими унікальними даними вже існує'; }
    else if (error.code === 'P2025') { status = 404; message = 'Запис не знайдено'; }
    else if (error.code === 'P2003') { status = 400; message = 'Операція порушує зв’язки між записами'; }
  }
  if (status >= 500) {
    console.error({ method: req.method, path: req.originalUrl, error: error.message, stack: process.env.NODE_ENV === 'development' ? error.stack : undefined });
    message = 'Внутрішня помилка сервера';
  }
  res.status(status).json({ error: message, code: status >= 500 ? 'INTERNAL_ERROR' : error.code || 'REQUEST_ERROR' });
}
