const REPO = 'spikedbug69/New-Log-Follows';
const BRANCH = 'main';

export default async function handler(req, res) {
  const headers = { 'User-Agent': 'journal-site', Accept: 'application/vnd.github+json' };
  if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;

  const get = async (url, opts) => {
    const r = await fetch(url, opts);
    if (!r.ok) throw new Error(`GitHub returned ${r.status}`);
    return r;
  };

  try {
    const api = `https://api.github.com/repos/${REPO}`;
    const { sha } = await (await get(`${api}/commits/${BRANCH}`, { headers })).json();
    const { tree } = await (await get(`${api}/git/trees/${sha}?recursive=1`, { headers })).json();
    const raw = `https://raw.githubusercontent.com/${REPO}/${sha}/`;

    const files = tree.filter(f => /^Day\d+\/readme\.md$/i.test(f.path));
    const entries = await Promise.all(files.map(async f => {
      const dir = f.path.split('/')[0];
      const text = await (await get(raw + f.path)).text();
      return { day: Number(dir.slice(3)), base: `${raw}${dir}/`, text };
    }));

    // Hide untouched copies of the template
    const written = entries
      .filter(e => !/^#\s*(Day \[N\]|Professional Journal Template)/im.test(e.text))
      .sort((a, b) => b.day - a.day);

    res.setHeader('Cache-Control', 's-maxage=180, stale-while-revalidate=600');
    res.status(200).json(written);
  } catch (err) {
    res.setHeader('Cache-Control', 'no-store');
    res.status(502).json({ error: err.message });
  }
}
