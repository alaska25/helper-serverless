import User from '../models/User.js';

export const PLANS = {
  free: { runs: 20 },
  pro: { runs: 500 },
};

export async function consumeRun(userId) {
  const month = new Date().toISOString().slice(0, 7);
  await User.updateOne(
    { _id: userId, usageMonth: { $ne: month } },
    { $set: { usageMonth: month, usageCount: 0 } }
  );

  const user = await User.findById(userId).select('plan');
  if (!user) return false;
  const { runs } = PLANS[user.plan] || PLANS.free;

  const result = await User.updateOne(
    { _id: userId, usageCount: { $lt: runs } },
    { $inc: { usageCount: 1 } }
  );
  return result.modifiedCount === 1;
}