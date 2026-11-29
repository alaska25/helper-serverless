import { Router } from 'express';
import Connection from '../models/Connection.js';
import Automation from '../models/Automation.js';
import protect from '../middleware/auth.js';
import rateLimit from '../middleware/rateLimit.js';
import { encrypt } from '../services/crypto.js';
import { verifyPage } from '../services/facebook.js';

const router = Router();
router.use(protect);

router.get('/', async (req, res) => {
  res.json(await Connection.find({ user: req.user._id }).sort('-createdAt')); // tokenEnc is select:false
});

router.post('/facebook', rateLimit({ max: 10 }), async (req, res) => {
  try {
    const { label, pageId, accessToken } = req.body;
    if (!label || !pageId || !accessToken) return res.status(400).json({ message: 'Label, Page ID and access token are required' });
    const pageName = await verifyPage(pageId.trim(), accessToken.trim()); // fails if token/ID is wrong
    const conn = await Connection.create({
      user: req.user._id,
      label,
      pageId: pageId.trim(),
      pageName,
      tokenEnc: encrypt(accessToken.trim()),
    });
    res.status(201).json(conn);
  } catch (e) {
    res.status(400).json({ message: e.message });
  }
});

router.delete('/:id', async (req, res) => {
  const inUse = await Automation.exists({ user: req.user._id, 'delivery.connection': req.params.id });
  if (inUse) return res.status(400).json({ message: 'This connection is used by an automation. Change or delete that automation first.' });
  await Connection.deleteOne({ _id: req.params.id, user: req.user._id });
  res.json({ message: 'Deleted' });
});

export default router;
