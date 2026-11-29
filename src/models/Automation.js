import mongoose from 'mongoose';
import crypto from 'crypto';

export const CATEGORIES = ['social', 'customer_service', 'email', 'workflow', 'report', 'content'];

const automationSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    name: { type: String, required: true, trim: true },
    category: { type: String, enum: CATEGORIES, default: 'content' },
    system: { type: String, default: 'You are a helpful business assistant.' },
    // Placeholders: {{input}}, {{date}}, {{knowledge}}
    prompt: { type: String, required: true },
    useKnowledge: { type: Boolean, default: false },
    trigger: {
      type: { type: String, enum: ['manual', 'schedule', 'webhook'], default: 'manual' },
      cron: { type: String, default: '' },
    },
    webhookToken: { type: String, default: () => crypto.randomBytes(24).toString('hex'), index: true },
    delivery: {
      type: { type: String, enum: ['none', 'email', 'webhook', 'facebook'], default: 'none' },
      to: { type: String, default: '' },
      url: { type: String, default: '' },
      connection: { type: mongoose.Schema.Types.ObjectId, ref: 'Connection' },
      requireApproval: { type: Boolean, default: true },
    },
    enabled: { type: Boolean, default: true },
    lastRunAt: Date,
    runCount: { type: Number, default: 0 },
  },
  { timestamps: true }
);

export default mongoose.model('Automation', automationSchema);
