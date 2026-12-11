import express from 'express';
import cookieParser from 'cookie-parser';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';
import dotenv from 'dotenv';
import { apiRouter, authMiddleware } from './server/routes.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();

// Parse port and host from CLI arguments or environment variables
const portArgIndex = process.argv.indexOf('--port');
const cliPort = portArgIndex !== -1 && process.argv[portArgIndex + 1] ? Number(process.argv[portArgIndex + 1]) : null;
const PORT = cliPort || Number(process.env.PORT) || 3000;

const hostArgIndex = process.argv.indexOf('--host');
const cliHost = hostArgIndex !== -1 && process.argv[hostArgIndex + 1] ? process.argv[hostArgIndex + 1] : null;
const HOST = cliHost || process.env.HOST || '0.0.0.0';

const isProduction = process.env.NODE_ENV === 'production';
// Disable X-Powered-By to prevent framework fingerprinting
app.disable('x-powered-by');

// Ensure uploads directory exists and mount static serving for blueprint maps
const uploadsDir = path.resolve(process.cwd(), 'data', 'uploads');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}
app.use('/uploads', express.static(uploadsDir, { maxAge: '30d' }));

// Security Headers Middleware
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-XSS-Protection', '1; mode=block');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

// Request body parser with payload size protection (supports high-res blueprint scans)
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));
app.use(cookieParser());

// Lightweight in-memory rate limiter for login to prevent brute force attacks
const loginAttempts = new Map<string, { count: number; resetAt: number }>();
app.use('/api/auth/login', (req, res, next) => {
  if (req.method !== 'POST') return next();
  const ip = req.ip || req.socket.remoteAddress || 'unknown';
  const now = Date.now();
  const record = loginAttempts.get(ip);
  if (record && record.resetAt > now) {
    if (record.count >= 15) {
      res.status(429).json({ error: 'Too many login attempts. Please wait 1 minute before trying again.' });
      return;
    }
    record.count++;
  } else {
    loginAttempts.set(ip, { count: 1, resetAt: now + 60000 });
  }
  next();
});

// Mount authentication middleware
app.use('/api', authMiddleware, apiRouter);

// Health check endpoint
app.get('/healthz', (_req, res) => {
  res.json({ status: 'ok', system: 'PlotView', timestamp: new Date().toISOString() });
});

// Safe global error handler: never leak internal stack traces to clients
app.use((err: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error('[PlotView Server Error]:', err);
  if (res.headersSent) return;
  const status = Number(err.status) || 500;
  const message = status < 500 ? (err.message || 'Request error') : 'Internal server error occurred';
  res.status(status).json({ error: message });
});

async function startServer() {
  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa'
    });
    app.use(vite.middlewares);
  } else {
    // Production: serve built static files from dist
    const distPath = path.resolve(__dirname, 'dist');
    if (!fs.existsSync(path.resolve(distPath, 'index.html'))) {
      console.warn('[PlotView] Warning: dist/index.html not found. Run "npm run build" before starting in production mode.');
    }
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distPath, 'index.html'));
    });
  }

  const server = app.listen(PORT, HOST, () => {
    const displayHost = HOST === '0.0.0.0' ? 'localhost' : HOST;
    console.log(`[PlotView] Server listening on http://${displayHost}:${PORT} (${isProduction ? 'production' : 'development'})`);
  });

  server.on('error', (err: NodeJS.ErrnoException) => {
    if (err.code === 'EADDRINUSE') {
      console.error(`[PlotView] Port ${PORT} is already in use. Close the existing process or run with --port <number> (e.g. PORT=3001 npm run dev).`);
      process.exit(1);
    }
    throw err;
  });

  const shutdown = () => {
    server.close(() => {
      process.exit(0);
    });
  };
  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}

startServer().catch(err => {
  console.error('[PlotView] Failed to start server:', err);
  process.exit(1);
});
