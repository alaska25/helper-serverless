import mongoose from 'mongoose';

const runSchema = new mongoose.Schema(
  {
    automation: { type: mongoose.Schema.Types.ObjectId, ref: 'Automation', required: true, index: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    source: { type: String, enum: ['manual', 'schedule', 'webhook'], default: 'manual' },
    input: { type: String, default: '' },
    output: { type: String, default: '' },
    status: { type: String, enum: ['ok', 'error'], default: 'ok' },
    error: { type: String, default: '' },
    delivery: { type: String, default: '' },
    // Set when the output is waiting for the user to approve posting it
    pendingPost: { connection: { type: mongoose.Schema.Types.ObjectId, ref: 'Connection' } },
    durationMs: Number,
  },
  { timestamps: true }
);

export default mongoose.model('Run', runSchema);
