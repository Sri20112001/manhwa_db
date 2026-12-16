import { Platform } from 'react-native';
import { Directory, File, Paths } from 'expo-file-system';

import { registerLocalLibraryManifestHandlers, type LocalEntry } from './store';

const ROOT_DIR_NAME = 'local-library';
const MANIFEST_FILE_NAME = 'inkshelf-library.json';

interface LocalLibraryManifest {
  schema: 'inkshelf.localLibrary.v1';
  updatedAt: string;
  items: Record<string, LocalEntry>;
}

function getManifestFile(): File | null {
  if (Platform.OS === 'web') return null;
  const dir = new Directory(Paths.document, ROOT_DIR_NAME);
  dir.create({ intermediates: true, idempotent: true });
  return new File(dir, MANIFEST_FILE_NAME);
}

/**
 * Writes the local library index to `<document>/local-library/inkshelf-library.json`
 * so metadata and series mappings are persisted as a readable JSON file on disk.
 */
export async function writeLocalLibraryManifest(items: Record<string, LocalEntry>): Promise<void> {
  try {
    const file = getManifestFile();
    if (!file) return;
    const payload: LocalLibraryManifest = {
      schema: 'inkshelf.localLibrary.v1',
      updatedAt: new Date().toISOString(),
      items,
    };
    file.create({ overwrite: true });
    file.write(JSON.stringify(payload, null, 2));
  } catch {
    // Non-fatal: AsyncStorage remains the primary Zustand persistence layer.
  }
}

/**
 * Reads `<document>/local-library/inkshelf-library.json` if present on disk.
 */
export async function readLocalLibraryManifest(): Promise<Record<string, LocalEntry> | null> {
  try {
    if (Platform.OS === 'web') return null;
    const dir = new Directory(Paths.document, ROOT_DIR_NAME);
    const file = new File(dir, MANIFEST_FILE_NAME);
    if (!file.exists) return null;
    const raw = await file.text();
    const parsed = JSON.parse(raw) as Partial<LocalLibraryManifest>;
    if (parsed?.schema !== 'inkshelf.localLibrary.v1' || !parsed.items || typeof parsed.items !== 'object') {
      return null;
    }
    return parsed.items;
  } catch {
    return null;
  }
}

export function getLocalLibraryManifestPath(): string {
  if (Platform.OS === 'web') return 'Browser localStorage';
  return `${ROOT_DIR_NAME}/${MANIFEST_FILE_NAME}`;
}

export function initLocalLibraryManifestSync(): void {
  registerLocalLibraryManifestHandlers({
    read: readLocalLibraryManifest,
    write: writeLocalLibraryManifest,
  });
}
