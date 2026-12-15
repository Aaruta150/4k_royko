import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { rateLimit } from 'express-rate-limit';
import swaggerUi from 'swagger-ui-express';
import openapi from './openapi.js';
import errorHandler from './middleware/error.middleware.js';
import { auditRequests } from './middleware/audit.middleware.js';
import authRoutes from './routes/auth.routes.js';
import userRoutes from './routes/user.routes.js';
import projectRoutes from './routes/project.routes.js';
import taskRoutes from './routes/task.routes.js';
import commentRoutes from './routes/comment.routes.js';
import attachmentRoutes from './routes/attachment.routes.js';
import notificationRoutes from './routes/notification.routes.js';
import {
  collectHttpMetrics,
  getMetrics,
  getMetricsContentType
} from '../monitoring/metrics.js';

const app = express();

app.use(helmet());
app.use(cors({
  origin: [
    'http://localhost:3000',
    'http://localhost:5173'
  ],
  credentials: true
}));

app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));

app.use(collectHttpMetrics);

app.get('/metrics', async (req, res, next) => {
  try {
    res.set('Content-Type', getMetricsContentType());
    res.end(await getMetrics());
  } catch (error) {
    next(error);
  }
});

app.use('/api/', rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: Number(process.env.RATE_LIMIT) || 100,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'Забагато запитів з цієї IP-адреси, спробуйте пізніше' }
}));

app.use('/api/auth/login', rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: Number(process.env.AUTH_RATE_LIMIT) || 10,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'Забагато спроб входу. Спробуйте пізніше.' }
}));

app.get('/health', (req, res) => res.json({
  status: 'ok',
  application: 'TaskFlow API'
}));

app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(openapi, {
  explorer: true,
  customSiteTitle: 'TaskFlow API'
}));

app.get('/api/docs.json', (req, res) => res.json(openapi));

app.use(auditRequests);
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/projects', projectRoutes);
app.use('/api/tasks', taskRoutes);
app.use('/api/comments', commentRoutes);
app.use('/api/attachments', attachmentRoutes);
app.use('/api/notifications', notificationRoutes);

app.use((req, res) => res.status(404).json({
  error: 'Маршрут не знайдено',
  code: 'NOT_FOUND'
}));

app.use(errorHandler);

export default app;
