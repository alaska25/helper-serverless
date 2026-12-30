import 'dotenv/config';
import 'express-async-errors'; // Express 4 only
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import limit from 'express-rate-limit';
import connectDB from './config/db.js';
import authRoutes from './routes/auth.js';
import automationRoutes from './routes/automations.js';
import runRoutes from './routes/runs.js';
import knowledgeRoutes from './routes/knowledge.js';
import webhookRoutes from './routes/webhooks.js';
import connectionRoutes from './routes/connections.js';
import billingRoutes from './routes/billing.js';
import { startScheduler } from './services/scheduler.js';

if (!process.env.JWT_SECRET) {
  console.error('JWT_SECRET missing. Copy .env.example to .env first.');
  process.exit(1);
}

// CLIENT_ORIGIN can hold several addresses separated by commas.
const allowedOrigins = (process.env.CLIENT_ORIGIN || '')
  .split(',')
  .map((o) => o.trim().replace(/\/$/, ''))
  .filter(Boolean);
if (process.env.NODE_ENV === 'production' && !allowedOrigins.length) {
  console.error('CLIENT_ORIGIN is required in production.');
  process.exit(1);
}

const app = express();
app.set('trust proxy', 1); // Render runs behind a proxy
app.use(helmet());
app.use(cors({ origin: allowedOrigins.length ? allowedOrigins : '*' }));
app.use(express.json({ limit: '1mb' }));
app.use(express.text({ type: 'text/plain', limit: '1mb' }));

app.get('/api/health', (_req, res) =>
  res.json({ ok: true, aiConfigured: !!(process.env.GROQ_API_KEY || process.env.ANTHROPIC_API_KEY) })
);

// Slow down password guessing.
const authLimit = limit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  message: { message: 'Too many attempts. Try again in 15 minutes.' },
});
app.use('/api/auth', authLimit, authRoutes);
app.use('/api/automations', automationRoutes);
app.use('/api/runs', runRoutes);
app.use('/api/knowledge', knowledgeRoutes);
app.use('/api/webhooks', webhookRoutes);
app.use('/api/connections', connectionRoutes);
if (process.env.BILLING_ENABLED === 'true') app.use('/api/billing', billingRoutes);

app.use((_req, res) => res.status(404).json({ message: 'Not found' }));
app.use((err, _req, res, _next) => {
  console.error(err);
  const status = err.status || 500;
  res.status(status).json({ message: status < 500 ? 'Invalid request' : 'Something went wrong. Please try again.' });
});

process.on('unhandledRejection', (e) => console.error('Unhandled rejection:', e));

const PORT = process.env.PORT || 5001;
connectDB()
  .then(async () => {
    app.listen(PORT, () => console.log(`API on port ${PORT}`));
    await startScheduler();
  })
  .catch((e) => {
    console.error('Failed to start:', e.message);
    process.exit(1);
  });