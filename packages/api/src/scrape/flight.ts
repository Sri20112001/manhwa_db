/**
 * Helpers for reading Next.js App Router SSR HTML. Pages stream their data as
 * `self.__next_f.push([1,"..."])` chunks; joining the decoded chunks yields the
 * RSC "flight" payload containing the props the server rendered with.
 */

const PUSH_RE = /self\.__next_f\.push\(\[1,"((?:[^"\\]|\\.)*)"\]\)/g;

export function decodeNextFlight(html: string): string {
  const chunks: string[] = [];
  PUSH_RE.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = PUSH_RE.exec(html))) {
    const raw = match[1] ?? '';
    try {
      chunks.push(JSON.parse(`"${raw}"`) as string);
    } catch {
      chunks.push(
        raw
          .replace(/\\"/g, '"')
          .replace(/\\n/g, '\n')
          .replace(/\\r/g, '\r')
          .replace(/\\t/g, '\t')
          .replace(/\\\\/g, '\\'),
      );
    }
  }
  return chunks.join('');
}

/**
 * Given the index of an opening `{` or `[`, returns the balanced slice that
 * ends the object/array. String contents and escapes are skipped.
 */
export function extractBalanced(text: string, start: number): string | null {
  const opener = text[start];
  if (opener !== '{' && opener !== '[') return null;

  const stack: string[] = [opener];
  let inString = false;
  let escaped = false;

  for (let index = start + 1; index < text.length; index += 1) {
    const char = text[index];
    if (inString) {
      if (escaped) {
        escaped = false;
      } else if (char === '\\') {
        escaped = true;
      } else if (char === '"') {
        inString = false;
      }
      continue;
    }

    if (char === '"') {
      inString = true;
      continue;
    }

    if (char === '{' || char === '[') {
      stack.push(char);
    } else if (char === '}' || char === ']') {
      const expected = char === '}' ? '{' : '[';
      if (stack[stack.length - 1] !== expected) return null;
      stack.pop();
      if (stack.length === 0) return text.slice(start, index + 1);
    }
  }

  return null;
}

/** Parses a flight JSON slice, restoring RSC-encoded date tokens. */
export function parseFlightJson<T = unknown>(raw: string): T {
  const cleaned = raw
    .replace(/"\$D([^"]*)"/g, '"$1"')
    .replace(/"\$undefined"/g, 'null')
    .replace(/"\$NaN"/g, 'null');
  return JSON.parse(cleaned) as T;
}

/**
 * Extracts the JSON value that follows a `"key":` marker inside the flight
 * payload. `offset` lets callers target the `key` occurrence they mean.
 */
export function extractFlightValue<T = unknown>(
  flight: string,
  marker: string,
  searchFrom = 0,
): T | null {
  const markerIndex = flight.indexOf(marker, searchFrom);
  if (markerIndex === -1) return null;
  let valueStart = markerIndex + marker.length;
  while (valueStart < flight.length && /\s/.test(flight[valueStart] ?? '')) valueStart += 1;
  const raw = extractBalanced(flight, valueStart);
  if (!raw) return null;
  try {
    return parseFlightJson<T>(raw);
  } catch {
    return null;
  }
}

/** Decodes a single JSON string token found in the flight text. */
export function parseFlightString(raw: string): string {
  try {
    return JSON.parse(`"${raw}"`) as string;
  } catch {
    return raw;
  }
}

export function extractFlightArray<T = unknown>(
  flight: string,
  marker: string,
): T[] | null {
  const markerIndex = flight.indexOf(marker);
  if (markerIndex === -1) return null;
  let valueStart = markerIndex + marker.length;
  while (valueStart < flight.length && /\s/.test(flight[valueStart] ?? '')) valueStart += 1;
  if (flight[valueStart] !== '[') return null;
  const raw = extractBalanced(flight, valueStart);
  if (!raw) return null;
  try {
    return parseFlightJson<T[]>(raw);
  } catch {
    return null;
  }
}
