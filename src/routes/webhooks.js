import { Router } from 'express';
import Automation from '../models/Automation.js';
import rateLimit from '../middleware/rateLimit.js';
import { runAutomation } from '../services/runner.js';

// Public endpoint: the long random token in the URL is the credential.
const router = Router();

router.post('/:token', rateLimit({ max: 30, keyFn: (req) => req.params.token }), async (req, res) => {
  const auto = await Automation.findOne({ webhookToken: req.params.token });
  if (!auto || !auto.enabled || auto.trigger.type !== 'webhook')
    return res.status(404).json({ message: 'Not found' });
  const body = req.body;
  const input = typeof body === 'string' ? body : body?.input ?? JSON.stringify(body, null, 2);
  const run = await runAutomation(auto, input, 'webhook');
  res.json({ status: run.status, output: run.output, error: run.error });
});

export default router;
