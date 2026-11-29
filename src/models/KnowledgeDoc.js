import mongoose from 'mongoose';

const schema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    title: { type: String, required: true, trim: true },
    content: { type: String, required: true, maxlength: 20000 },
  },
  { timestamps: true }
);

export default mongoose.model('KnowledgeDoc', schema);
