import nodemailer from 'nodemailer';
import Connection from '../models/Connection.js';
import { postToPage } from './facebook.js';

const PRIVATE_HOST = /^(localhost|127\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.|0\.|\[?::1\]?)/i;

export function isSafeUrl(raw) {
  try {
    const u = new URL(raw);
    return ['http:', 'https:'].includes(u.protocol) && !PRIVATE_HOST.test(u.hostname);
  } catch {
    return false;
  }
}

let transporter;
function getTransporter() {
  if (!process.env.SMTP_HOST) throw new Error('SMTP is not configured in server/.env');
  transporter ??= nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT) || 587,
    auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined,
  });
  return transporter;
}

export async function deliver(automation, output) {
  const d = automation.delivery || {};
  if (d.type === 'email') {
    if (!d.to) throw new Error('Delivery email address missing');
    await getTransporter().sendMail({
      from: process.env.SMTP_FROM || process.env.SMTP_USER,
      to: d.to,
      subject: `[AI Automation] ${automation.name}`,
      text: output,
    });
    return `Emailed to ${d.to}`;
  }
  if (d.type === 'webhook') {
    if (!isSafeUrl(d.url)) throw new Error('Delivery webhook URL is invalid or points to a private address');
    const res = await fetch(d.url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ automation: automation.name, category: automation.category, output }),
      signal: AbortSignal.timeout(10000),
    });
    return `Webhook responded ${res.status}`;
  }
  if (d.type === 'facebook') {
    const conn = await Connection.findOne({ _id: d.connection, user: automation.user }).select('+tokenEnc');
    if (!conn) throw new Error('Facebook connection not found');
    const id = await postToPage(conn, output);
    return `Posted to Facebook (post ${id})`;
  }
  return '';
}
