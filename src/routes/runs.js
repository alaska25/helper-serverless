import { Router } from 'express';
import Run from '../models/Run.js';
import Connection from '../models/Connection.js';
import User from '../models/User.js';
import protect from '../middleware/auth.js';
import rateLimit from '../middleware/rateLimit.js';
import { postToPage } from '../services/facebook.js';
import { PLANS } from '../services/usage.js';

const router = Router();
router.use(protect);

router.get('/', async (req, res) => {
  const filter = { user: req.user._id };
  if (req.query.automationId) filter.automation = req.query.automationId;
  res.json(await Run.find(filter).sort('-createdAt').limit(100).populate('automation', 'name category'));
});

router.get('/stats', async (req, res) => {
  const [total, failed, pending] = await Promise.all([
    Run.countDocuments({ user: req.user._id }),
    Run.countDocuments({ user: req.user._id, status: 'error' }),
    Run.countDocuments({ user: req.user._id, 'pendingPost.connection': { $exists: true } }),
  ]);
  res.json({ total, failed, success: total - failed, pending });
});

router.get('/usage', async (req, res) => {
  const user = await User.findById(req.user._id).select('plan usageMonth usageCount');
  const month = new Date().toISOString().slice(0, 7);
  const plan = user.plan || 'free';
  res.json({
    plan,
    used: user.usageMonth === month ? user.usageCount : 0,
    limit: PLANS[plan].runs,
  });
});

// Approve (optionally edited) text and publish it to Facebook.
router.post('/:id/post', rateLimit({ max: 10 }), async (req, res) => {
  const run = await Run.findOne({ _id: req.params.id, user: req.user._id });
  if (!run?.pendingPost?.connection) return res.status(404).json({ message: 'Nothing waiting for approval' });
  const conn = await Connection.findOne({ _id: run.pendingPost.connection, user: req.user._id }).select('+tokenEnc');
  if (!conn) return res.status(400).json({ message: 'Facebook connection no longer exists' });
  const text = String(req.body.text ?? run.output).trim();
  if (!text) return res.status(400).json({ message: 'Post text is empty' });
  try {
    const id = await postToPage(conn, text);
    run.output = text;
    run.delivery = `Posted to Facebook (post ${id})`;
    run.pendingPost = undefined;
    await run.save();
    res.json(run);
  } catch (e) {
    res.status(400).json({ message: e.message });
  }
});

router.post('/:id/discard', async (req, res) => {
  const run = await Run.findOne({ _id: req.params.id, user: req.user._id });
  if (!run) return res.status(404).json({ message: 'Not found' });
  run.pendingPost = undefined;
  run.delivery = 'Discarded (not posted)';
  await run.save();
  res.json(run);
});

export default router;