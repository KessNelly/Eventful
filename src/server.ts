import app from './app';
import { config } from './config';
import { getRedis } from './config/redis';
import { notificationService } from './services/notification.service';
import prisma from './config/database';

async function bootstrap() {
  try {
    // Connect Redis
    const redis = getRedis();
    await redis.connect().catch(() => {
      console.warn('⚠️  Redis not available – caching disabled');
    });

    // Start reminder cron
    if (!config.isTest) {
      notificationService.startCron();
    }

    const server = app.listen(config.port, () => {
      console.log(`
╔══════════════════════════════════════════════════╗
║           🎟️  EVENTFUL API SERVER               ║
╠══════════════════════════════════════════════════╣
║  Environment : ${config.env.padEnd(32)}║
║  Port        : ${String(config.port).padEnd(32)}║
║  API Prefix  : ${config.apiPrefix.padEnd(32)}║
║  Docs        : http://localhost:${config.port}/docs${' '.repeat(11)}║
╚══════════════════════════════════════════════════╝
      `);
    });

    const shutdown = async (signal: string) => {
      console.log(`\n${signal} received. Shutting down gracefully...`);
      server.close(async () => {
        await prisma.$disconnect();
        redis.disconnect();
        process.exit(0);
      });
    };

    process.on('SIGTERM', () => shutdown('SIGTERM'));
    process.on('SIGINT', () => shutdown('SIGINT'));
  } catch (error) {
    console.error('Failed to start server:', error);
    process.exit(1);
  }
}

bootstrap();
