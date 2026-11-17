import { createApp } from './app';
import { prisma } from './config/db';
import { env } from './config/env';

const app = createApp();
const server = app.listen(env.PORT, () => console.log(`CareerOS API listening on :${env.PORT} (${env.NODE_ENV})`));

const shutdown = async () => {
  server.close();
  await prisma.$disconnect();
  process.exit(0);
};
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
