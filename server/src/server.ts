import { createApp } from './app';
import { prisma } from './config/db';
import { env } from './config/env';
import { startLocalS3 } from './services/localS3';

// In development, auto-start lightweight local S3 if endpoint is local and port 9000 is free
if (
  env.NODE_ENV === 'development' &&
  env.S3_ENDPOINT &&
  (env.S3_ENDPOINT.includes('localhost:9000') || env.S3_ENDPOINT.includes('127.0.0.1:9000'))
) {
  startLocalS3(9000);
}

const app = createApp();
const server = app.listen(env.PORT, () =>
  console.log(`CareerOS API listening on :${env.PORT} (${env.NODE_ENV})`)
);

const shutdown = async () => {
  server.close();
  await prisma.$disconnect();
  process.exit(0);
};
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
