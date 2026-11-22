import { startLocalS3 } from '../src/services/localS3';
import { env } from '../src/config/env';

const port = Number(process.env.S3_PORT || 9000);

startLocalS3(port).then(() => {
  console.log(`[Local S3] Ready for connections.`);
  console.log(`[Local S3] Endpoint: http://127.0.0.1:${port}`);
  console.log(`[Local S3] Default Bucket: ${env.S3_BUCKET}`);
});
