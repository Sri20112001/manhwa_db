#!/usr/bin/env node
/**
 * Renders launcher icons and favicons for WaifuDB and the legacy variants.
 *
 *   npm run icons
 *
 * Each icon is a full-bleed 1024x1024 image plus a transparent adaptive-icon
 * foreground and a 96px favicon. All glyphs share the rose brand gradient and
 * the AMOLED background.
 */
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import sharp from 'sharp';

const OUT = resolve('assets/images');

const ROSE = `
  <linearGradient id="rose" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="1024" y2="1024">
    <stop offset="0" stop-color="#A8C7FA"/>
    <stop offset="0.55" stop-color="#8AB4F8"/>
    <stop offset="1" stop-color="#4D8DF6"/>
  </linearGradient>
  <radialGradient id="glow" gradientUnits="userSpaceOnUse" cx="512" cy="450" r="560">
    <stop offset="0" stop-color="#8AB4F8" stop-opacity="0.32"/>
    <stop offset="1" stop-color="#8AB4F8" stop-opacity="0"/>
  </radialGradient>`;

const GLYPHS = {
  /* Unified WaifuDB app: heart with a sparkle, art + catalogue in one. */
  waifudb: `
    <g fill="none" stroke="url(#rose)" stroke-width="62" stroke-linejoin="round">
      <path d="M512 744 C330 618 282 500 358 426 C418 368 486 390 512 446 C538 390 606 368 666 426 C742 500 694 618 512 744 Z"/>
    </g>
    <path d="M706 248 L730 306 L788 330 L730 354 L706 412 L682 354 L624 330 L682 306 Z" fill="url(#rose)"/>`,
  /* Catalogue: three book spines on a shelf with record dots underneath. */
  db: `
    <g fill="none" stroke="url(#rose)" stroke-width="58" stroke-linecap="round" stroke-linejoin="round">
      <path d="M300 690 H724"/>
      <rect x="330" y="410" width="96" height="240" rx="18"/>
      <rect x="464" y="330" width="96" height="320" rx="18"/>
      <rect x="598" y="470" width="96" height="180" rx="18"/>
    </g>
    <g fill="url(#rose)">
      <circle cx="378" cy="766" r="20"/>
      <circle cx="512" cy="766" r="20"/>
      <circle cx="646" cy="766" r="20"/>
    </g>`,
  /* Reading: an open book with a ribbon bookmark. */
  reader: `
    <g fill="none" stroke="url(#rose)" stroke-width="58" stroke-linecap="round" stroke-linejoin="round">
      <path d="M268 400 C366 344 462 344 512 392 C562 344 658 344 756 400 L756 664 C658 610 562 610 512 664 C462 610 366 610 268 664 Z"/>
      <path d="M512 392 V664"/>
    </g>
    <path d="M560 354 H620 V494 L590 468 L560 494 Z" fill="url(#rose)"/>`,
  /* Gallery: fanned photo cards with a landscape inside the front one. */
  gallery: `
    <g fill="none" stroke="url(#rose)" stroke-width="44" stroke-linejoin="round">
      <g transform="rotate(-15 512 610)">
        <rect x="352" y="426" width="308" height="372" rx="26"/>
      </g>
      <g transform="rotate(14 512 610)">
        <rect x="352" y="426" width="308" height="372" rx="26"/>
      </g>
      <rect x="352" y="426" width="308" height="372" rx="26" fill="#0B0B0B"/>
    </g>
    <g fill="none" stroke="url(#rose)" stroke-width="38" stroke-linecap="round" stroke-linejoin="round">
      <circle cx="438" cy="510" r="26"/>
      <path d="M396 720 L482 620 L536 674 L588 608 L628 720"/>
    </g>`,
};

const FAVICON_TRANSFORMS = {
  waifudb: 'translate(512 512) scale(1.35) translate(-512 -486)',
  db: 'translate(512 512) scale(1.45) translate(-512 -544)',
  reader: 'translate(512 512) scale(1.35) translate(-512 -524)',
  gallery: 'translate(512 512) scale(1.5) translate(-506 -612)',
};

function iconSvg(glyph, withBackground) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">
    <defs>${ROSE}</defs>
    ${withBackground ? '<rect width="1024" height="1024" fill="#0B0D11"/><circle cx="512" cy="470" r="430" fill="url(#glow)"/>' : ''}
    ${glyph}
  </svg>`;
}

function faviconSvg(variant, glyph) {
  const transform = FAVICON_TRANSFORMS[variant];
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">
    <defs>
      ${ROSE}
      <clipPath id="squircle">
        <rect x="32" y="32" width="960" height="960" rx="224"/>
      </clipPath>
    </defs>
    <rect x="32" y="32" width="960" height="960" rx="224" fill="#0B0B0B"/>
    <g clip-path="url(#squircle)">
      <circle cx="512" cy="470" r="460" fill="url(#glow)"/>
    </g>
    <rect x="32" y="32" width="960" height="960" rx="224" fill="none" stroke="#27272A" stroke-width="16"/>
    <g transform="${transform}">
      ${glyph}
    </g>
  </svg>`;
}

async function render(name, svg, size) {
  const file = resolve(OUT, name);
  let pipeline = sharp(Buffer.from(svg));
  if (size) {
    pipeline = pipeline.resize(size, size);
  }
  await pipeline.png({ compressionLevel: 9 }).toFile(file);
  console.log('  wrote', file);
}

await mkdir(OUT, { recursive: true });

for (const [variant, glyph] of Object.entries(GLYPHS)) {
  await render(`icon-${variant}.png`, iconSvg(glyph, true));
  await render(`adaptive-${variant}.png`, iconSvg(glyph, false));
  await render(`favicon-${variant}.png`, faviconSvg(variant, glyph), 96);
}

// Keep the legacy single-icon names working for any older config.
await writeFile(resolve(OUT, 'icon.png'), await sharp(resolve(OUT, 'icon-waifudb.png')).toBuffer());
await writeFile(
  resolve(OUT, 'adaptive-icon.png'),
  await sharp(resolve(OUT, 'adaptive-waifudb.png')).toBuffer(),
);
await writeFile(
  resolve(OUT, 'favicon.png'),
  await sharp(resolve(OUT, 'favicon-db.png')).toBuffer(),
);
await render('splash.png', iconSvg(GLYPHS.db, true));
console.log('Icons and splash ready.');
