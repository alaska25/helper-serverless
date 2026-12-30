import { Router } from 'express';
import User from '../models/User.js';
import protect from '../middleware/auth.js';

const router = Router();

async function paypal(path, body) {
  const base = process.env.PAYPAL_API;
  const auth = Buffer.from(`${process.env.PAYPAL_CLIENT_ID}:${process.env.PAYPAL_SECRET}`).toString('base64');
  const t = await fetch(`${base}/v1/oauth2/token`, {
    method: 'POST',
    headers: { Authorization: `Basic ${auth}`, 'Content-Type': 'application/x-www-form-urlencoded' },
    body: 'grant_type=client_credentials',
  });
  if (!t.ok) throw new Error('PayPal login failed');
  const { access_token } = await t.json();
  const r = await fetch(`${base}${path}`, {
    method: body ? 'POST' : 'GET',
    headers: { Authorization: `Bearer ${access_token}`, 'Content-Type': 'application/json' },
    body: body && JSON.stringify(body),
  });
  if (!r.ok) throw new Error(`PayPal error ${r.status}`);
  return r.json();
}

router.post('/subscribe', protect, async (req, res) => {
  try {
    if (req.user.plan === 'pro') return res.status(400).json({ message: 'You are already on Pro' });
    const site = 'https://arman-automation-support.vercel.app';
    const sub = await paypal('/v1/billing/subscriptions', {
      plan_id: process.env.PAYPAL_PLAN_ID,
      custom_id: String(req.user._id),
      application_context: { return_url: site, cancel_url: site },
    });
    res.json({ url: sub.links.find((l) => l.rel === 'approve').href });
  } catch (e) {
    res.status(500).json({ message: e.message });
  }
});

router.post('/webhook', async (req, res) => {
  try {
    const check = await paypal('/v1/notifications/verify-webhook-signature', {
      auth_algo: req.get('paypal-auth-algo'),
      cert_url: req.get('paypal-cert-url'),
      transmission_id: req.get('paypal-transmission-id'),
      transmission_sig: req.get('paypal-transmission-sig'),
      transmission_time: req.get('paypal-transmission-time'),
      webhook_id: process.env.PAYPAL_WEBHOOK_ID,
      webhook_event: req.body,
    });
    if (check.verification_status !== 'SUCCESS') return res.sendStatus(400);

    if (req.body.event_type.startsWith('BILLING.SUBSCRIPTION.')) {
      const sub = await paypal(`/v1/billing/subscriptions/${req.body.resource.id}`);
      if (sub.plan_id === process.env.PAYPAL_PLAN_ID) {
        if (sub.status === 'ACTIVE') {
          await User.updateOne({ _id: sub.custom_id }, { plan: 'pro', paypalSubscriptionId: sub.id });
        } else {
          await User.updateOne({ _id: sub.custom_id, paypalSubscriptionId: sub.id }, { plan: 'free' });
        }
      }
    }
    res.sendStatus(200);
  } catch (e) {
    console.error(e.message);
    res.sendStatus(500);
  }
});

export default router;