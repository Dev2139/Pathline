import { createServer } from 'node:http';
import { Server as SocketIOServer } from 'socket.io';
import { ensureDatabase } from './config/database.js';
import { createApp } from './app.js';
import { env } from './config/env.js';
import { logger } from './config/logger.js';
import { setSocketServer } from './sockets/realtime.js';

async function bootstrap(): Promise<void> {
  const app = createApp({ manageDatabase: true });
  const httpServer = createServer(app);

  const io = new SocketIOServer(httpServer, {
    cors: {
      origin: (origin, callback) => {
        const allowedOrigins = env.CORS_ORIGINS.split(',').map((value) => value.trim());
        if (
          !origin ||
          allowedOrigins.includes(origin) ||
          (env.NODE_ENV === 'development' && /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origin))
        ) {
          callback(null, true);
          return;
        }
        callback(new Error('Origin not allowed by Socket.IO CORS'));
      },
      credentials: true,
    },
  });
  setSocketServer(io);

  io.on('connection', (socket) => {
    logger.debug({ socketId: socket.id }, 'Socket connected');
  });

  try {
    await ensureDatabase();
    logger.info('Connected to MongoDB');
  } catch (err) {
    logger.warn(
      { errorType: err instanceof Error ? err.name : 'Unknown' },
      'MongoDB connection unavailable at startup; readiness will report degraded',
    );
  }

  httpServer.listen(env.PORT, () => {
    logger.info({ port: env.PORT, env: env.NODE_ENV }, `${env.BRAND_NAME} backend listening`);
  });
}

if (!process.env.VERCEL) void bootstrap();
