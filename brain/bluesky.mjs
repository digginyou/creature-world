// Posts to Bluesky with an app password (never his real password). Credentials come from the
// environment only: BLUESKY_HANDLE and BLUESKY_APP_PASSWORD, both Actions secrets.
// Without them nothing is published and nothing is lost: approved posts wait.
import { readFile } from 'node:fs/promises';

const PDS = 'https://bsky.social/xrpc';
export const hasBluesky = (env) => Boolean(env.BLUESKY_HANDLE?.trim() && env.BLUESKY_APP_PASSWORD?.trim());

export async function publishPost({ text, alt, imagePath = null, env, fetchImpl = fetch, now = new Date() }) {
  const handle = env.BLUESKY_HANDLE.trim();
  const password = env.BLUESKY_APP_PASSWORD.trim();
  const redact = (e) => new Error(String(e.message).split(password).join('[secret]').slice(0, 200));
  try {
    const sess = await fetchImpl(`${PDS}/com.atproto.server.createSession`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier: handle, password }), signal: AbortSignal.timeout(20000),
    });
    if (!sess.ok) throw new Error(`Bluesky login answered ${sess.status}`);
    const { accessJwt, did } = await sess.json();
    const record = { $type: 'app.bsky.feed.post', text, createdAt: now.toISOString(), langs: ['en'] };
    if (imagePath) {
      const bytes = await readFile(imagePath);
      if (bytes.length > 950_000) throw new Error('image too large for Bluesky');
      const up = await fetchImpl(`${PDS}/com.atproto.repo.uploadBlob`, {
        method: 'POST', headers: { 'Content-Type': 'image/jpeg', Authorization: `Bearer ${accessJwt}` },
        body: bytes, signal: AbortSignal.timeout(30000),
      });
      if (!up.ok) throw new Error(`Bluesky upload answered ${up.status}`);
      const { blob } = await up.json();
      record.embed = { $type: 'app.bsky.embed.images', images: [{ alt: alt || 'Noodle', image: blob }] };
    }
    const res = await fetchImpl(`${PDS}/com.atproto.repo.createRecord`, {
      method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${accessJwt}` },
      body: JSON.stringify({ repo: did, collection: 'app.bsky.feed.post', record }), signal: AbortSignal.timeout(20000),
    });
    if (!res.ok) throw new Error(`Bluesky post answered ${res.status}`);
    return { uri: (await res.json()).uri };
  } catch (error) { throw redact(error); }
}
