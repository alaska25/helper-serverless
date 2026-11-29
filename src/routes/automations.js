import { Router } from 'express';
import cron from 'node-cron';
import Automation from '../models/Automation.js';
import Run from '../models/Run.js';
import Connection from '../models/Connection.js';
import protect from '../middleware/auth.js';
import rateLimit from '../middleware/rateLimit.js';
import { TEMPLATES } from '../services/templates.js';
import { runAutomation } from '../services/runner.js';
import { schedule, unschedule } from '../services/scheduler.js';
import { isSafeUrl } from '../services/delivery.js';

const router = Router();
router.use(protect);

const FIELDS = ['name', 'category', 'system', 'prompt', 'useKnowledge', 'trigger', 'delivery', 'enabled'];
const pick = (b) => Object.fromEntries(FIELDS.filter((k) => b[k] !== undefined).map((k) => [k, b[k]]));

async function validate(data, userId) {
  if (data.trigger?.type === 'schedule' && !cron.validate(data.trigger.cron || ''))
    return 'Invalid cron expression (example: 0 9 * * 1-5)';
  const d = data.delivery;
  if (d?.type === 'webhook' && !isSafeUrl(d.url)) return 'Delivery webhook must be a public http(s) URL';
  if (d?.type === 'email' && !d.to) return 'Delivery email address required';
  if (d?.type === 'facebook') {
    if (!d.connection || !(await Connection.exists({ _id: d.connection, user: userId })))
      return 'Choose a connected Facebook Page (add one in the Connections tab)';
    if (data.trigger?.type === 'webhook' && d.requireApproval === false)
      return 'Webhook-triggered automations must require approval before posting to Facebook';
  }
  return null;
}

router.get('/templates', (_req, res) => res.json(TEMPLATES));

router.get('/', async (req, res) => {
  res.json(await Automation.find({ user: req.user._id }).sort('-createdAt'));
});

router.post('/', async (req, res) => {
  try {
    const data = pick(req.body);
    const err = await validate(data, req.user._id);
    if (err) return res.status(400).json({ message: err });
    const auto = await Automation.create({ ...data, user: req.user._id });
    schedule(auto);
    res.status(201).json(auto);
  } catch (e) {
    res.status(400).json({ message: e.message });
  }
});

const findOwned = (req) => Automation.findOne({ _id: req.params.id, user: req.user._id });

router.put('/:id', async (req, res) => {
  try {
    const auto = await findOwned(req);
    if (!auto) return res.status(404).json({ message: 'Not found' });
    const data = pick(req.body);
    const err = await validate({ trigger: auto.trigger, delivery: auto.delivery, ...data }, req.user._id);
    if (err) return res.status(400).json({ message: err });
    Object.assign(auto, data);
    await auto.save();
    schedule(auto);
    res.json(auto);
  } catch (e) {
    res.status(400).json({ message: e.message });
  }
});

router.delete('/:id', async (req, res) => {
  const auto = await findOwned(req);
  if (!auto) return res.status(404).json({ message: 'Not found' });
  unschedule(auto._id);
  await Run.deleteMany({ automation: auto._id });
  await auto.deleteOne();
  res.json({ message: 'Deleted' });
});

router.post('/:id/run', rateLimit({ max: 15 }), async (req, res) => {
  const auto = await findOwned(req);
  if (!auto) return res.status(404).json({ message: 'Not found' });
  res.json(await runAutomation(auto, req.body.input || '', 'manual'));
});

export default router;
