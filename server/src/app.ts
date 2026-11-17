import compression from 'compression';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import morgan from 'morgan';
import { env, isProd } from './config/env';
import { errorHandler, notFoundHandler } from './middleware/error';
import { csrfGuard, globalLimiter } from './middleware/security';
import { api } from './routes';
import { systemSettings } from './modules/auth/auth.routes';

export function createApp() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(helmet());
  app.use(cors({ origin: env.CLIENT_URL, credentials: true }));
  app.use(compression());
  app.use(express.json({ limit: '1mb' }));
  app.use(cookieParser());
  if (env.NODE_ENV === 'development') app.use(morgan('dev'));
  // Maintenance mode blocks everything except health and admin sign-in so operators can still get in.
  app.use('/api', async (req, res, next) => {
    try {
      if ((await systemSettings()).maintenanceMode && !/^\/(health|auth|admin)/.test(req.path)) return res.status(503).json({ error: { code: 'MAINTENANCE', message: 'CareerOS is undergoing maintenance. Please try again shortly.' } });
    } catch { /* settings unavailable: fail open */ }
    next();
  });
  app.use('/api', globalLimiter, csrfGuard, api);
  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
