import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import connectDB from './config/db.js';
import authRoutes from './routes/auth.js';
import automationRoutes from './routes/automations.js';
import runRoutes from './routes/runs.js';
import knowledgeRoutes from './routes/knowledge.js';
import webhookRoutes from './routes/webhooks.js';
import connectionRoutes from './routes/connections.js';
import { startScheduler } from './services/scheduler.js';

if (!process.env.JWT_SECRET) {
  console.error('JWT_SECRET missing. Copy .env.example to .env first.');
  process.exit(1);
}

const app = express();
// CLIENT_ORIGIN can hold several addresses separated by commas.
const allowedOrigins = (process.env.CLIENT_ORIGIN || '')
  .split(',')
  .map((o) => o.trim().replace(/\/$/, ''))
  .filter(Boolean);
app.use(cors({ origin: allowedOrigins.length ? allowedOrigins : '*' }));
app.use(express.json({ limit: '1mb' }));
app.use(express.text({ type: 'text/plain', limit: '1mb' }));

app.get('/api/health', (_req, res) =>
  res.json({ ok: true, aiConfigured: !!(process.env.GROQ_API_KEY || process.env.ANTHROPIC_API_KEY) })
);
app.use('/api/auth', authRoutes);
app.use('/api/automations', automationRoutes);
app.use('/api/runs', runRoutes);
app.use('/api/knowledge', knowledgeRoutes);
app.use('/api/webhooks', webhookRoutes);
app.use('/api/connections', connectionRoutes);

const PORT = process.env.PORT || 5001;
connectDB()
  .then(async () => {
    app.listen(PORT, () => console.log(`API on http://localhost:${PORT}`));
    await startScheduler();
  })
  .catch((e) => {
    console.error('Failed to start:', e.message);
    process.exit(1);
  });