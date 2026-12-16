const IMAGE_EXTS = new Set(['jpg', 'jpeg', 'png', 'webp', 'gif', 'avif']);

export function isSupportedImageName(name: string): boolean {
  const clean = name.split(/[?#]/)[0] ?? name;
  const dot = clean.lastIndexOf('.');
  if (dot === -1) return false;
  return IMAGE_EXTS.has(clean.slice(dot + 1).toLowerCase());
}

export function sortImageNames(names: string[]): string[] {
  return [...names].sort((a, b) =>
    a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' }),
  );
}

export function parseTitleAndChapter(rawName: string): { title: string; chapterNumber: number } {
  const base = rawName
    .replace(/\.(cbz|zip|cbr)$/i, '')
    .replace(/[_]+/g, ' ')
    .trim();

  const chMatch = base.match(/(?:^|\s)(?:ch(?:apter)?\.?|c\.?|#)\s*(\d+(?:\.\d+)?)\s*$/i);
  if (chMatch && chMatch[1]) {
    const chapterNumber = Number(chMatch[1]);
    const title = base.slice(0, chMatch.index).replace(/[-–—:\s]+$/, '').trim() || base;
    return { title, chapterNumber: Number.isFinite(chapterNumber) ? chapterNumber : 1 };
  }

  return { title: base || 'Imported Chapter', chapterNumber: 1 };
}
