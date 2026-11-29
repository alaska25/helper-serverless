// Supports Groq (default if GROQ_API_KEY is set) or Anthropic Claude.
// Choose explicitly with AI_PROVIDER=groq or AI_PROVIDER=anthropic.

const provider = () =>
  (process.env.AI_PROVIDER || (process.env.GROQ_API_KEY ? 'groq' : 'anthropic')).toLowerCase();

async function viaGroq({ system, prompt, maxTokens }) {
  const key = process.env.GROQ_API_KEY;
  if (!key) throw new Error('GROQ_API_KEY is not set');
  const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
    body: JSON.stringify({
      model: process.env.GROQ_MODEL || 'llama-3.3-70b-versatile',
      max_tokens: maxTokens,
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: prompt },
      ],
    }),
    signal: AbortSignal.timeout(60000),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`Groq: ${data.error?.message || `HTTP ${res.status}`}`);
  return (data.choices?.[0]?.message?.content || '').trim();
}

let anthropic;
async function viaAnthropic({ system, prompt, maxTokens }) {
  if (!process.env.ANTHROPIC_API_KEY) throw new Error('ANTHROPIC_API_KEY is not set');
  if (!anthropic) {
    const { default: Anthropic } = await import('@anthropic-ai/sdk');
    anthropic = new Anthropic();
  }
  const res = await anthropic.messages.create({
    model: process.env.AI_MODEL || 'claude-sonnet-5-5',
    max_tokens: maxTokens,
    system,
    messages: [{ role: 'user', content: prompt }],
  });
  return res.content.filter((b) => b.type === 'text').map((b) => b.text).join('\n').trim();
}

export async function generate({ system, prompt, maxTokens = 2000 }) {
  return provider() === 'groq'
    ? viaGroq({ system, prompt, maxTokens })
    : viaAnthropic({ system, prompt, maxTokens });
}