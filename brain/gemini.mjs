// Talks to the Gemini API. The key comes from the environment only and is never logged.
const BASE = 'https://generativelanguage.googleapis.com/v1beta';
export const DEFAULT_MODELS = ['gemini-flash-lite-latest', 'gemini-flash-latest', 'gemini-3.1-flash-lite'];

export const redact = (message, key) => String(message).split(key || '\u0000').join('[key]').slice(0, 300);

export function parseReply(raw) {
  const start = raw.indexOf('{');
  const end = raw.lastIndexOf('}');
  if (start < 0 || end <= start) throw new Error('reply held no JSON object');
  return JSON.parse(raw.slice(start, end + 1));
}

export async function think({ key, system, prompt, model, fetchImpl = fetch }) {
  if (!key) throw new Error('no GEMINI_API_KEY secret is set');
  const models = [...new Set([model, ...DEFAULT_MODELS].filter(Boolean))];
  let lastError;
  for (const name of models) {
    try {
      const res = await fetchImpl(`${BASE}/models/${encodeURIComponent(name)}:generateContent`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: system }] },
          contents: [{ role: 'user', parts: [{ text: prompt }] }],
          generationConfig: { temperature: 1.1, maxOutputTokens: 8192, responseMimeType: 'application/json' },
        }),
        signal: AbortSignal.timeout(60000),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(`${name}: HTTP ${res.status} ${body?.error?.message ?? ''}`);
      }
      const data = await res.json();
      const raw = (data?.candidates?.[0]?.content?.parts ?? []).filter((p) => !p.thought).map((p) => p.text ?? '').join('');
      return { reply: parseReply(raw), model: name };
    } catch (error) {
      lastError = new Error(redact(error.message, key));
    }
  }
  throw lastError;
}
