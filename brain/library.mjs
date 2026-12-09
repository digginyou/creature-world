// His library is Wikipedia: whatever he gets curious about, he can look up.
const HEADERS = { 'User-Agent': 'creature-world/1.0 (a small creature learning things; GitHub Actions)' };

async function getJson(url, fetchImpl) {
  const res = await fetchImpl(url, { headers: HEADERS, signal: AbortSignal.timeout(15000) });
  if (!res.ok) return null;
  return res.json();
}

export async function lookUp(topic, fetchImpl = fetch) {
  if (!topic) return null;
  try {
    const search = await getJson(`https://en.wikipedia.org/w/api.php?action=query&list=search&format=json&srlimit=1&srsearch=${encodeURIComponent(topic)}`, fetchImpl);
    const title = search?.query?.search?.[0]?.title;
    if (!title) return null;
    const page = await getJson(`https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title.replace(/ /g, '_'))}`, fetchImpl);
    if (!page?.extract) return null;
    return {
      title: page.title,
      extract: page.extract.slice(0, 1600),
      url: `https://en.wikipedia.org/wiki/${encodeURIComponent(page.title.replace(/ /g, '_'))}`,
    };
  } catch {
    return null; // no book today
  }
}
