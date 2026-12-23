import { createServer } from 'node:http';
import { Server as SocketIOServer } from 'socket.io';
import { closeDatabase, ensureDatabase } from './config/database.js';
import { createApp } from './app.js';
import { env } from './config/env.js';
import { logger } from './config/logger.js';
import { setSocketServer } from './sockets/realtime.js';
import { NotificationOutboxService } from './services/sms/NotificationOutboxService.js';
import { SMSDeliveryReportService } from './services/sms/SMSDeliveryReportService.js';
import { NotificationEventHandler } from './services/sms/NotificationEventHandler.js';

const SHUTDOWN_GUARD_KEY = '__pathlineShutdownHooksRegistered';

function registerGracefulShutdown(
  httpServer: ReturnType<typeof createServer>,
  io: SocketIOServer,
  smsWorkerTimer?: NodeJS.Timeout,
): void {
  const g = globalThis as unknown as Record<string, boolean | undefined>;
  if (g[SHUTDOWN_GUARD_KEY]) return;
  g[SHUTDOWN_GUARD_KEY] = true;

  let shuttingDown = false;

  const shutdown = async (signal: NodeJS.Signals) => {
    if (shuttingDown) return;
    shuttingDown = true;
    logger.info({ signal }, 'Graceful shutdown initiated');
    if (smsWorkerTimer) {
      clearInterval(smsWorkerTimer);
    }

    const forceTimer = setTimeout(() => {
      logger.error({ signal }, 'Graceful shutdown timed out; forcing process exit');
      process.exit(1);
    }, 10_000);
    forceTimer.unref();

    try {
      await new Promise<void>((resolve) => {
        io.close(() => resolve());
      });
      await new Promise<void>((resolve) => {
        if (!httpServer.listening) {
          resolve();
          return;
        }
        httpServer.close(() => resolve());
      });
      await closeDatabase(signal);
      clearTimeout(forceTimer);
      process.exit(0);
    } catch (err) {
      logger.error(
        { signal, errorType: err instanceof Error ? err.name : 'Unknown' },
        'Error during graceful shutdown',
      );
      clearTimeout(forceTimer);
      process.exit(1);
    }
  };

  process.once('SIGTERM', () => {
    void shutdown('SIGTERM');
  });
  process.once('SIGINT', () => {
    void shutdown('SIGINT');
  });
}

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

  let smsWorkerTimer: NodeJS.Timeout | undefined;
  if (!process.env.VERCEL && env.NODE_ENV !== 'test') {
    smsWorkerTimer = setInterval(() => {
      void NotificationOutboxService.processPendingBatch(15, 'server-interval').catch(() => undefined);
      void SMSDeliveryReportService.pollPendingDeliveryReports(15).catch(() => undefined);
      void NotificationEventHandler.processDueReportReminders(15).catch(() => undefined);
    }, 60_000);
    smsWorkerTimer.unref();
  }

  registerGracefulShutdown(httpServer, io, smsWorkerTimer);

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
