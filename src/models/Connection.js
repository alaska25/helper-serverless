import mongoose from 'mongoose';

const schema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    type: { type: String, enum: ['facebook'], default: 'facebook' },
    label: { type: String, required: true, trim: true },
    pageId: { type: String, required: true, trim: true },
    pageName: { type: String, default: '' },
    tokenEnc: { type: String, required: true, select: false }, // never returned by default
  },
  { timestamps: true }
);

export default mongoose.model('Connection', schema);
