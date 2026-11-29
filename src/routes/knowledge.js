import { Router } from 'express';
import KnowledgeDoc from '../models/KnowledgeDoc.js';
import protect from '../middleware/auth.js';

const router = Router();
router.use(protect);

router.get('/', async (req, res) => res.json(await KnowledgeDoc.find({ user: req.user._id }).sort('-updatedAt')));

router.post('/', async (req, res) => {
  try {
    const { title, content } = req.body;
    res.status(201).json(await KnowledgeDoc.create({ user: req.user._id, title, content }));
  } catch (e) {
    res.status(400).json({ message: e.message });
  }
});

router.delete('/:id', async (req, res) => {
  await KnowledgeDoc.deleteOne({ _id: req.params.id, user: req.user._id });
  res.json({ message: 'Deleted' });
});

export default router;
