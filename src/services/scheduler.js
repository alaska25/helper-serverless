import cron from 'node-cron';
import Automation from '../models/Automation.js';
import { runAutomation } from './runner.js';

const tasks = new Map();

export function unschedule(id) {
  const t = tasks.get(String(id));
  if (t) {
    t.stop();
    tasks.delete(String(id));
  }
}

export function schedule(automation) {
  unschedule(automation._id);
  const { type, cron: expr } = automation.trigger || {};
  if (!automation.enabled || type !== 'schedule' || !cron.validate(expr)) return;

  const task = cron.schedule(expr, async () => {
    try {
      const fresh = await Automation.findById(automation._id);
      if (fresh?.enabled) await runAutomation(fresh, '', 'schedule');
    } catch (e) {
      console.error('Scheduled run failed:', e.message);
    }
  });
  tasks.set(String(automation._id), task);
}

export async function startScheduler() {
  const list = await Automation.find({ enabled: true, 'trigger.type': 'schedule' });
  list.forEach(schedule);
  console.log(`Scheduler started with ${list.length} scheduled automation(s)`);
}
