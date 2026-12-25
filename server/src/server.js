import { createApp } from './app.js';
import { connectDatabase, disconnectDatabase } from './config/db.js';
import { getEnv } from './config/env.js';

async function startServer() {
  const env = getEnv();
  await connectDatabase(env.MONGODB_URI);

  const app = createApp();
  const server = app.listen(env.PORT, () => {
    console.log(`[CloudOps API] Running in ${env.NODE_ENV} mode on port ${env.PORT}`);
  });

  const shutdown = async (signal) => {
    console.log(`[CloudOps API] Received ${signal}. Shutting down gracefully...`);
    server.close(async () => {
      await disconnectDatabase();
      process.exit(0);
    });
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

startServer().catch((err) => {
  console.error('[CloudOps API] Failed to start:', err.message);
  process.exit(1);
});
