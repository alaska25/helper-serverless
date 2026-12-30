import 'dotenv/config';

const { PAYPAL_CLIENT_ID: id, PAYPAL_SECRET: secret } = process.env;
const base = 'https://api-m.sandbox.paypal.com';

async function post(path, auth, body, type = 'application/json') {
  const r = await fetch(base + path, {
    method: 'POST',
    headers: { Authorization: auth, 'Content-Type': type },
    body,
  });
  const data = await r.json();
  if (!r.ok) throw new Error(JSON.stringify(data));
  return data;
}

const basic = 'Basic ' + Buffer.from(`${id}:${secret}`).toString('base64');
const { access_token } = await post('/v1/oauth2/token', basic,
  'grant_type=client_credentials', 'application/x-www-form-urlencoded');
const bearer = `Bearer ${access_token}`;

const product = await post('/v1/catalogs/products', bearer,
  JSON.stringify({ name: 'AI Automation Hub Pro', type: 'SERVICE' }));

const plan = await post('/v1/billing/plans', bearer, JSON.stringify({
  product_id: product.id,
  name: 'Pro Monthly',
  billing_cycles: [{
    frequency: { interval_unit: 'MONTH', interval_count: 1 },
    tenure_type: 'REGULAR',
    sequence: 1,
    total_cycles: 0,
    pricing_scheme: { fixed_price: { value: '10', currency_code: 'USD' } },
  }],
  payment_preferences: { auto_bill_outstanding: true },
}));

console.log('PAYPAL_PLAN_ID=' + plan.id);