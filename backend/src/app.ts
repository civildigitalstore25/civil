import express, { type Express, type NextFunction, type Request, type Response } from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import routes from './routes/index.js';
import { config } from './config/index.js';
import { ensureDbReady } from './config/db.js';
import { getPool } from './db/odm.js';
import { productOpenGraph } from './controllers/ogController.js';

const app: Express = express();

// nginx terminates HTTPS and forwards the client address (needed by express-rate-limit).
app.set('trust proxy', 1);

const withWwwVariants = (url: string): string[] => {
  try {
    const parsed = new URL(url);
    const host = parsed.hostname;
    const altHost = host.startsWith('www.') ? host.slice(4) : `www.${host}`;
    const primary = parsed.origin;
    parsed.hostname = altHost;
    return [primary, parsed.origin];
  } catch {
    return url ? [url] : [];
  }
};

const allowedOrigins = [
  ...withWwwVariants(config.frontendUrl),
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://localhost:3000',
  'http://127.0.0.1:3000',
  'https://www.civildigitalstore.com',
  'https://civildigitalstore.com',
].filter(Boolean);

app.use(helmet({
  crossOriginResourcePolicy: { policy: 'cross-origin' },
}));

app.use(
  cors({
    origin: (origin, callback) => {
      // Reflect allowed origins; never throw — an Error here becomes a 500 without
      // ACAO headers, which Chrome reports as a CORS failure on PATCH approve/reject.
      if (!origin || allowedOrigins.includes(origin) || !config.isProduction) {
        callback(null, true);
        return;
      }
      callback(null, false);
    },
    credentials: true,
    methods: ['GET', 'HEAD', 'PUT', 'PATCH', 'POST', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    optionsSuccessStatus: 204,
  })
);

app.use(express.json({ limit: '100kb' }));
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

// Liveness only — does not touch the database.
app.get('/health', (_req, res) => {
  res.json({ ok: true });
});

// Readiness, used by the VPS deploy script before a release goes live: checks MySQL too.
app.get('/api/health', async (_req, res) => {
  try {
    await ensureDbReady();
    await getPool().query('SELECT 1');
    res.json({ ok: true, db: 'mysql' });
  } catch {
    res.status(503).json({ ok: false });
  }
});

app.use(async (_req: Request, _res: Response, next: NextFunction) => {
  try {
    await ensureDbReady();
    next();
  } catch (error) {
    next(error);
  }
});

app.get('/', (_req, res) => {
  res.json({ ok: true, service: 'civil-backend' });
});

// Share previews for social crawlers (nginx routes crawler requests for /<slug> here).
app.get('/api/og/:slug', productOpenGraph);

app.use('/api', routes);

app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  const message = err instanceof Error ? err.message : 'Internal Server Error';
  console.error('Request failed:', err);
  res.status(500).json({
    error: 'Internal Server Error',
    message,
  });
});

export default app;
