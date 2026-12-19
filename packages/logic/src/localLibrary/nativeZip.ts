import { requireOptionalNativeModule } from 'expo-modules-core';

export interface NativeZipIndexResult {
  entries: string[];
  coverExtracted: boolean;
}

export interface NativeZipExtractTarget {
  archivePath: string;
  outPath: string;
}

interface LocalZipNativeModule {
  takePersistablePermission(uriString: string): Promise<boolean>;
  indexArchive(uriString: string, coverOutPath: string): Promise<NativeZipIndexResult>;
  extractEntries(
    uriString: string,
    targets: NativeZipExtractTarget[],
  ): Promise<Record<string, string>>;
}

let cachedModule: LocalZipNativeModule | null | undefined;

export function getNativeLocalZip(): LocalZipNativeModule | null {
  if (cachedModule !== undefined) return cachedModule;
  try {
    cachedModule = requireOptionalNativeModule<LocalZipNativeModule>('LocalZip');
  } catch {
    cachedModule = null;
  }
  return cachedModule;
}
