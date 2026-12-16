import { SITE_FETCH_BASE_URL } from '@manhwa/shared/constants/config';

import { throttleRequest } from '../throttle';

/**
 * The site's SSR pages and a few read-only internal JSON endpoints are not
 * part of API v1. They inspect the User-Agent (non-browser clients such as
 * bare curl get a Cloudflare 403), so send one explicitly. On Expo web in
 * development requests go through the Metro dev proxy; a production web build
 * cannot read these pages directly because of CORS.
 */
export const SITE_USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36';

async function siteRequest(path: string, accept: string, label: string): Promise<Response> {
  await throttleRequest('get');
  const url = `${SITE_FETCH_BASE_URL}${path}`;
  let response: Response;
  try {
    response = await fetch(url, {
      headers: {
        Accept: accept,
        'User-Agent': SITE_USER_AGENT,
      },
    });
  } catch (error) {
    throw new Error(`Could not load ${label}. Check your connection and try again.`, {
      cause: error,
    });
  }

  if (response.status === 404) {
    throw new Error(`${label} was not found.`);
  }
  if (!response.ok) {
    throw new Error(`Could not load ${label} (status ${response.status}).`);
  }
  return response;
}

export async function fetchSiteHtml(path: string, label = 'the page'): Promise<string> {
  const response = await siteRequest(
    path,
    'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
    label,
  );
  return response.text();
}

export async function fetchSiteJson<T = unknown>(path: string, label = 'the page'): Promise<T> {
  const response = await siteRequest(path, 'application/json', label);
  try {
    return (await response.json()) as T;
  } catch (error) {
    throw new Error(`${label} returned an invalid response.`, { cause: error });
  }
}
