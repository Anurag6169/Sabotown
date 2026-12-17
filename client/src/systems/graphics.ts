// Graphics quality (visual-style: performance budget). "high" turns on everything (grass,
// clouds, post-processing, soft shadows); "low" keeps the look but drops the costly parts.
// Picked by `?gfx=low|high` in the URL (tests use low), else the saved choice, else high.

export type GraphicsQuality = 'high' | 'low';

const KEY = 'sabotown.gfx';

function initialQuality(): GraphicsQuality {
  const fromUrl = new URLSearchParams(location.search).get('gfx');
  if (fromUrl === 'low' || fromUrl === 'high') return fromUrl;
  const saved = localStorage.getItem(KEY);
  return saved === 'low' ? 'low' : 'high';
}

/** Read once at start-up; changing it reloads the page. */
export const graphics = { quality: initialQuality() };
export const isHighQuality = (): boolean => graphics.quality === 'high';

export function setGraphicsQuality(q: GraphicsQuality): void {
  localStorage.setItem(KEY, q);
  // Drop a `?gfx=` from the URL, or it would win over the saved choice after the reload.
  const url = new URL(location.href);
  url.searchParams.delete('gfx');
  location.replace(url.toString());
}
