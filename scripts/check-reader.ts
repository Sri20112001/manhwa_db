/**
 * Fetches one live chapter from the reader site and runs it through the
 * app's parser, so a change in the site's page format shows up before users
 * hit it. Usage: npm run check:reader -- <series-slug> <chapter>
 * Pass --save to overwrite test/fixtures/reader-chapter.html with the page.
 */
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { parseReaderHtml } from '@manhwa/api/endpoints/reader';

const READER = process.env.EXPO_PUBLIC_READER_BASE_URL || 'https://pornhwareader.com';

async function main(): Promise<void> {
  const args = process.argv.slice(2).filter((arg) => !arg.startsWith('--'));
  const save = process.argv.includes('--save');
  const [slug, chapter = '1'] = args;
  if (!slug) {
    console.error('Usage: npm run check:reader -- <series-slug> [chapter] [--save]');
    process.exit(2);
  }

  const url = `${READER}/series/${encodeURIComponent(slug.toLowerCase())}/chapter-${chapter}`;
  const res = await fetch(url, { headers: { Accept: 'text/html' } });
  if (!res.ok) {
    console.error(`Reader returned HTTP ${res.status} for ${url}`);
    process.exit(1);
  }
  const html = await res.text();

  try {
    const parsed = parseReaderHtml(html);
    console.log(`OK  ${parsed.series.title} - ${parsed.title}`);
    console.log(`    ${parsed.pages.length} pages, next: ${parsed.next?.number ?? 'none'}, previous: ${parsed.previous?.number ?? 'none'}`);
  } catch (error) {
    console.error(`FAIL  ${error instanceof Error ? `${error.name}: ${error.message}` : String(error)}`);
    process.exitCode = 1;
  }

  if (save) {
    const target = join(__dirname, '..', 'test', 'fixtures', 'reader-chapter.html');
    writeFileSync(target, html);
    console.log(`Saved page to ${target}`);
  }
}

void main();
