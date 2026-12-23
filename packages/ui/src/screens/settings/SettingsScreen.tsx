import { useEffect, useState } from 'react';
import { Linking, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { useQueryClient } from '@tanstack/react-query';
import Constants from 'expo-constants';
import {
  ArrowLeft,
  Bell,
  Check,
  Download,
  ExternalLink,
  Globe,
  FolderOpen,
  HardDrive,
  Image as ImageIcon,
  Info,
  KeyRound,
  Lock,
  LogOut,
  Plus,
  RefreshCcw,
  Shield,
  Trash2,
} from '@manhwa/ui/icons';

import { cacheEntryCount, clearCache } from '@manhwa/api/cache';
import {
  exportBackupToJsonFile,
  exportKotatsuBackupFile,
  importBackupFromJsonFile,
  importKotatsuBackupFile,
} from '@manhwa/logic/backup/io';
import { useApiInfo } from '@manhwa/logic/hooks/useApiInfo';
import { asyncStoragePersister } from '@manhwa/logic/query/persistence';
import {
  downloadsSupported,
  galleryLocationLabel,
  gallerySupported,
  openGallery,
  useDownloadsStore,
} from '@manhwa/logic/downloads';
import { enqueueChapters } from '@manhwa/logic/downloads/queue';
import { authenticateWithBiometrics, isBiometricAvailable } from '@manhwa/shared/lib/biometrics';
import { hapticSelection, hapticSuccess, hapticWarning } from '@manhwa/shared/lib/haptics';
import { estimateCacheBytes } from '@manhwa/shared/lib/storage';
import { formatBytes } from '@manhwa/shared/lib/format';
import {
  addAndScanWatchedFolder,
  rescanWatchedFolders,
} from '@manhwa/logic/localLibrary/importer';
import { useLocalLibraryStore } from '@manhwa/logic/localLibrary/store';
import { disconnectAccount } from '@manhwa/logic/usecases/connectAccount';
import { useRootStore } from '@manhwa/logic/store';
import {
  requestChapterAlertPermission,
  setChapterCheckScheduled,
} from '@manhwa/logic/updates/backgroundTask';
import { checkForNewChapters } from '@manhwa/logic/updates/checker';
import { formatDistanceToNowStrict } from 'date-fns';
import { confirmAction } from '@manhwa/shared/lib/confirm';
import { useSafeBack } from '@manhwa/shared/lib/navigation';
import { loadApiKey, maskApiKey, peekApiKey } from '@manhwa/shared/lib/secure';
import type { AccentColor, TextSize, ThemeMode } from '@manhwa/shared/types/filters';
import { Avatar } from '@manhwa/ui/components/primitives/Avatar';
import { GlassHeader } from '@manhwa/ui/components/layout/GlassHeader';
import { ListAction, ListItem, ListSection } from '@manhwa/ui/components/layout/ListGroup';
import { IconButton } from '@manhwa/ui/components/primitives/IconButton';
import { Screen } from '@manhwa/ui/components/layout/Screen';
import { Chip } from '@manhwa/ui/components/primitives/Chip';
import { Switch } from '@manhwa/ui/components/primitives/Switch';
import { ACCENT_PALETTES } from '@manhwa/ui/theme/tokens';
import { useThemeColors } from '@manhwa/ui/theme/ThemeProvider';

function Field({ label, value, children }: { label: string; value?: string; children: React.ReactNode }) {
  return (
    <View className="gap-sm p-lg">
      <View className="flex-row items-center justify-between">
        <Text className="text-body font-inter-medium text-foreground">{label}</Text>
        {value ? <Text className="text-caption font-inter-medium text-muted">{value}</Text> : null}
      </View>
      {children}
    </View>
  );
}

export function SettingsScreen() {
  const { goBack, router } = useSafeBack();
  const queryClient = useQueryClient();
  const themeColors = useThemeColors();

  const uid = useRootStore((state) => state.uid);
  const username = useRootStore((state) => state.username);
  const themeMode = useRootStore((state) => state.themeMode);
  const textSize = useRootStore((state) => state.textSize);
  const accentColor = useRootStore((state) => state.accentColor);
  const biometricLockEnabled = useRootStore((state) => state.biometricLockEnabled);
  const libraryViewMode = useRootStore((state) => state.libraryViewMode);
  const setThemeMode = useRootStore((state) => state.setThemeMode);
  const setTextSize = useRootStore((state) => state.setTextSize);
  const setAccentColor = useRootStore((state) => state.setAccentColor);
  const setLibraryViewMode = useRootStore((state) => state.setLibraryViewMode);
  const setBiometricLockEnabled = useRootStore((state) => state.setBiometricLockEnabled);
  const chapterAlertsEnabled = useRootStore((state) => state.chapterAlertsEnabled);
  const setChapterAlertsEnabled = useRootStore((state) => state.setChapterAlertsEnabled);
  const chapterCheckAt = useRootStore((state) => state.chapterCheckAt);
  const [checkingChapters, setCheckingChapters] = useState(false);
  const pushToast = useRootStore((state) => state.pushToast);

  const downloads = useDownloadsStore((state) => state.items);
  const downloadCount = Object.keys(downloads).length;
  const downloadBytes = Object.values(downloads).reduce((sum, item) => sum + item.bytes, 0);

  const watchedFolders = useLocalLibraryStore((state) => state.watchedFolders);
  const removeWatchedFolder = useLocalLibraryStore((state) => state.removeWatchedFolder);
  const [scanningFolderUri, setScanningFolderUri] = useState<string | 'all' | null>(null);

  const [cacheCount, setCacheCount] = useState(() => cacheEntryCount());
  const [cacheBytes, setCacheBytes] = useState(0);
  const [maskedKey, setMaskedKey] = useState(() => maskApiKey(peekApiKey()));
  const [biometricSupported, setBiometricSupported] = useState(false);
  const [backupBusy, setBackupBusy] = useState(false);

  useEffect(() => {
    let active = true;
    void isBiometricAvailable().then((available) => {
      if (active) setBiometricSupported(available);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    void estimateCacheBytes().then((bytes) => {
      if (active) setCacheBytes(bytes);
    });
    return () => {
      active = false;
    };
  }, [cacheCount]);

  useEffect(() => {
    let active = true;
    void loadApiKey().then((key) => {
      if (active) setMaskedKey(maskApiKey(key));
    });
    return () => {
      active = false;
    };
  }, [uid]);

  const appVersion = Constants.expoConfig?.version ?? '1.0.0';
  const apiInfo = useApiInfo();
  const sdkVersion = Constants.expoConfig?.sdkVersion ?? '—';

  const handleClearCache = async () => {
    clearCache();
    queryClient.clear();
    try {
      await asyncStoragePersister.removeClient();
    } catch {
      // Nothing persisted to remove.
    }
    setCacheCount(cacheEntryCount());
    setCacheBytes(await estimateCacheBytes());
    pushToast('Cache cleared', 'success');
  };

  const handleToggleBiometricLock = async (next: boolean) => {
    if (!next) {
      hapticSelection();
      setBiometricLockEnabled(false);
      pushToast('Biometric lock disabled', 'info');
      return;
    }
    const available = await isBiometricAvailable();
    if (!available) {
      hapticWarning();
      pushToast('No biometric credentials configured on this device', 'error');
      return;
    }
    const res = await authenticateWithBiometrics('Confirm biometric lock');
    if (res.ok) {
      hapticSuccess();
      setBiometricLockEnabled(true);
      pushToast('Biometric lock enabled', 'success');
    } else {
      hapticWarning();
      pushToast(res.error ?? 'Biometric verification cancelled', 'info');
    }
  };

  const handleToggleChapterAlerts = async (next: boolean) => {
    hapticSelection();
    if (!next) {
      setChapterAlertsEnabled(false);
      void setChapterCheckScheduled(false).catch(() => {});
      pushToast('New chapter alerts turned off', 'info');
      return;
    }
    const allowed = await requestChapterAlertPermission();
    setChapterAlertsEnabled(true);
    void setChapterCheckScheduled(true).catch(() => {});
    pushToast(
      allowed
        ? 'You will be notified when series you read get new chapters'
        : 'Alerts will show in Notifications. Allow notifications in system settings to get them on your phone.',
      allowed ? 'success' : 'info',
    );
  };

  const handleCheckChaptersNow = async () => {
    if (checkingChapters) return;
    setCheckingChapters(true);
    try {
      const alerts = await checkForNewChapters({ force: true });
      pushToast(
        alerts.length === 0
          ? 'No new chapters yet'
          : `Found new chapters in ${alerts.length} series`,
        alerts.length === 0 ? 'info' : 'success',
      );
    } finally {
      setCheckingChapters(false);
    }
  };

  const handleAddWatchedFolder = async () => {
    if (scanningFolderUri) return;
    setScanningFolderUri('all');
    try {
      const res = await addAndScanWatchedFolder();
      if (res) {
        hapticSuccess();
        pushToast(
          res.added > 0
            ? `Added "${res.folderName}" (${res.added} archives)`
            : `Added "${res.folderName}" (up to date)`,
          'success',
        );
      }
    } catch (err) {
      hapticWarning();
      pushToast(err instanceof Error ? err.message : 'Could not add folder', 'error');
    } finally {
      setScanningFolderUri(null);
    }
  };

  const handleRescanWatchedFolders = async (targetUri?: string) => {
    if (scanningFolderUri) return;
    setScanningFolderUri(targetUri ?? 'all');
    try {
      const res = await rescanWatchedFolders(targetUri);
      hapticSuccess();
      pushToast(
        res.added > 0 ? `Added ${res.added} new archives` : 'Folders are up to date',
        res.added > 0 ? 'success' : 'info',
      );
    } catch (err) {
      hapticWarning();
      pushToast(err instanceof Error ? err.message : 'Rescan failed', 'error');
    } finally {
      setScanningFolderUri(null);
    }
  };

  const handleRemoveWatchedFolder = (uri: string, name: string) => {
    confirmAction(
      {
        title: 'Remove auto-scan folder',
        message: `Stop watching "${name}"? Already imported chapters stay in your local library.`,
        confirmLabel: 'Remove',
        destructive: true,
      },
      () => {
        removeWatchedFolder(uri);
        pushToast(`Removed "${name}"`, 'info');
      },
    );
  };

  const handleExportBackup = async () => {
    if (backupBusy) return;
    setBackupBusy(true);
    try {
      const { filename } = await exportBackupToJsonFile();
      hapticSuccess();
      pushToast(`Exported ${filename}`, 'success');
    } catch (err) {
      hapticWarning();
      pushToast(err instanceof Error ? err.message : 'Export failed', 'error');
    } finally {
      setBackupBusy(false);
    }
  };

  const handleImportBackup = async () => {
    if (backupBusy) return;
    setBackupBusy(true);
    try {
      const summary = await importBackupFromJsonFile();
      if (!summary) return;
      hapticSuccess();
      const parts = [
        `${summary.bookmarksAdded} bookmarks`,
        `${summary.historyMerged} history`,
        `${summary.localMappingsApplied} mappings`,
      ];
      if (summary.galleryFavoritesAdded > 0) parts.push(`${summary.galleryFavoritesAdded} gallery favorites`);
      if (summary.readerSettingsRestored) parts.push('reader settings');
      pushToast(`Merged ${parts.join(', ')}`, 'success');
      const restore = summary.downloadsToRestore;
      if (restore.length > 0 && downloadsSupported) {
        confirmAction(
          {
            title: 'Download chapters again?',
            message: `The backup lists ${restore.length} downloaded ${restore.length === 1 ? 'chapter' : 'chapters'} that aren't on this device. Add them to the download queue?`,
            confirmLabel: 'Queue downloads',
          },
          () => {
            let added = 0;
            const bySeries = new Map<string, typeof restore>();
            for (const item of restore) {
              bySeries.set(item.slug, [...(bySeries.get(item.slug) ?? []), item]);
            }
            for (const [slug, items] of bySeries) {
              added += enqueueChapters(
                slug,
                items[0]!.seriesTitle,
                items.map((item) => item.chapter),
              );
            }
            pushToast(`Queued ${added} ${added === 1 ? 'chapter' : 'chapters'} to download`, 'success');
          },
        );
      }
    } catch (err) {
      hapticWarning();
      pushToast(err instanceof Error ? err.message : 'Import failed', 'error');
    } finally {
      setBackupBusy(false);
    }
  };

  const handleExportKotatsu = async () => {
    if (backupBusy) return;
    setBackupBusy(true);
    try {
      const { filename } = await exportKotatsuBackupFile();
      hapticSuccess();
      pushToast(`Exported ${filename}`, 'success');
    } catch (err) {
      hapticWarning();
      pushToast(err instanceof Error ? err.message : 'Kotatsu export failed', 'error');
    } finally {
      setBackupBusy(false);
    }
  };

  const handleImportKotatsu = async () => {
    if (backupBusy) return;
    setBackupBusy(true);
    try {
      const summary = await importKotatsuBackupFile();
      if (!summary) return;
      hapticSuccess();
      pushToast(
        `Imported ${summary.historyMerged} history · ${summary.bookmarksAdded} bookmarks from Kotatsu`,
        'success',
      );
    } catch (err) {
      hapticWarning();
      pushToast(err instanceof Error ? err.message : 'Kotatsu import failed', 'error');
    } finally {
      setBackupBusy(false);
    }
  };

  const handleRevokeKey = () => {
    confirmAction(
      {
        title: 'Disconnect account?',
        message: 'This signs you out and removes your API key from this device.',
        confirmLabel: 'Disconnect',
        destructive: true,
      },
      () => {
        void disconnectAccount().then(() => {
          router.replace('/(auth)/onboarding');
        });
      },
    );
  };

  return (
    <Screen edges={['top']}>
      <GlassHeader
        edge={false}
        left={<IconButton icon={ArrowLeft} accessibilityLabel="Back" onPress={goBack} />}
        title="Settings"
      />

      <ScrollView showsVerticalScrollIndicator={false} contentContainerClassName="gap-xl p-lg pb-3xl">
        {/* Profile & Status Card */}
        <View className="gap-md rounded-2xl border border-border bg-card p-lg">
          <View className="flex-row items-center gap-md">
            <View className="rounded-full border-2 border-primary p-0.5">
              <Avatar name={username ?? 'User'} size={56} />
            </View>
            <View className="flex-1 gap-1">
              <Text className="font-inter-bold text-h3 text-foreground" numberOfLines={1}>
                {username ?? 'Connected user'}
              </Text>
              <View className="flex-row items-center gap-xs">
                <View className="h-2 w-2 rounded-full bg-success" />
                <Text className="text-caption text-muted" numberOfLines={1}>
                  Connected · ID {uid ?? 'local'}
                </Text>
              </View>
            </View>
          </View>

          <View className="flex-row items-center justify-between border-t border-border/60 pt-sm">
            <Text className="text-micro text-muted">
              Theme: <Text className="font-inter-semibold text-foreground">{themeMode}</Text>
            </Text>
            <Text className="text-micro text-muted">
              Lock:{' '}
              <Text className="font-inter-semibold text-foreground">
                {biometricLockEnabled ? 'On' : 'Off'}
              </Text>
            </Text>
            <Text className="text-micro text-muted">
              Offline:{' '}
              <Text className="font-inter-semibold text-foreground">{downloadCount}</Text>
            </Text>
          </View>
        </View>

        <ListSection title="Appearance">
          <Field label="Theme">
            <View className="flex-row flex-wrap gap-xs">
              {(
                [
                  { label: 'Dark', value: 'dark' },
                  { label: 'AMOLED', value: 'amoled' },
                  { label: 'Light', value: 'light' },
                ] as const
              ).map((option) => (
                <Chip
                  key={option.value}
                  label={option.label}
                  active={themeMode === option.value}
                  onPress={() => {
                    hapticSelection();
                    setThemeMode(option.value as ThemeMode);
                  }}
                />
              ))}
            </View>
          </Field>
          <Field label="Layout format">
            <View className="flex-row flex-wrap gap-xs">
              {(
                [
                  { label: 'Card', value: 'grid' },
                  { label: 'List', value: 'list' },
                ] as const
              ).map((option) => (
                <Chip
                  key={option.value}
                  label={option.label}
                  active={libraryViewMode === option.value}
                  onPress={() => {
                    hapticSelection();
                    setLibraryViewMode(option.value);
                  }}
                />
              ))}
            </View>
          </Field>
          <Field label="Accent colour" value={ACCENT_PALETTES[accentColor]?.label ?? accentColor}>
            <View className="flex-row flex-wrap justify-between gap-y-md">
              {(Object.keys(ACCENT_PALETTES) as AccentColor[]).map((key) => {
                const palette = ACCENT_PALETTES[key];
                const isSelected = accentColor === key;
                return (
                  <Pressable
                    key={key}
                    onPress={() => {
                      hapticSelection();
                      setAccentColor(key);
                    }}
                    accessibilityRole="button"
                    accessibilityLabel={`Accent colour ${palette.label}`}
                    accessibilityState={{ selected: isSelected }}
                    hitSlop={4}
                    className="items-center gap-xs active:opacity-75"
                  >
                    <View
                      className={`h-11 w-11 items-center justify-center rounded-full border-2 ${
                        isSelected ? 'border-foreground' : 'border-transparent'
                      }`}
                    >
                      <View
                        className="h-8 w-8 items-center justify-center rounded-full"
                        style={{ backgroundColor: palette.primary }}
                      >
                        {isSelected ? <Check size={16} color={themeColors.onPrimary} strokeWidth={3} /> : null}
                      </View>
                    </View>
                    <Text
                      className={`text-micro ${isSelected ? 'font-inter-semibold text-foreground' : 'text-muted'}`}
                    >
                      {palette.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </Field>
          <Field label="Text size">
            <View className="flex-row flex-wrap gap-xs">
              {(
                [
                  { label: 'Compact', value: 'compact' },
                  { label: 'Default', value: 'default' },
                  { label: 'Large', value: 'large' },
                ] as const
              ).map((option) => (
                <Chip
                  key={option.value}
                  label={option.label}
                  active={textSize === option.value}
                  onPress={() => {
                    hapticSelection();
                    setTextSize(option.value as TextSize);
                  }}
                />
              ))}
            </View>
          </Field>
        </ListSection>

        {downloadsSupported ? (
          <ListSection
            title="Downloads"
            footer={
              gallerySupported
                ? 'Every downloaded chapter is copied automatically to your phone gallery, in a "InkShelf - Series" album. Nothing to save by hand.'
                : undefined
            }
          >
            <ListItem
              icon={Download}
              title="Downloaded chapters"
              subtitle={
                downloadCount === 0
                  ? 'Nothing saved for offline reading'
                  : `${downloadCount} ${downloadCount === 1 ? 'chapter' : 'chapters'} · ${formatBytes(downloadBytes)}`
              }
              onPress={() => router.push('/downloads')}
            />
            {gallerySupported ? (
              <ListItem
                icon={ImageIcon}
                title="Phone gallery"
                subtitle={`Chapter images are added to ${galleryLocationLabel()} automatically`}
                trailing={
                  <ListAction
                    label="Open"
                    accessibilityLabel="Open the phone gallery"
                    onPress={() => void openGallery()}
                  />
                }
              />
            ) : null}
          </ListSection>
        ) : null}

        {Platform.OS !== 'web' ? (
          <ListSection
            title="New chapter alerts"
            footer="Checks the series you've read or bookmarked a few times a day and notifies you when new chapters appear. Your phone decides exactly when the check runs."
          >
            <ListItem
              icon={Bell}
              title="Notify me about new chapters"
              subtitle={
                chapterAlertsEnabled
                  ? chapterCheckAt
                    ? `Last checked ${formatDistanceToNowStrict(chapterCheckAt, { addSuffix: true })}`
                    : 'Waiting for the first check'
                  : 'Off'
              }
              trailing={
                <Switch
                  value={chapterAlertsEnabled}
                  onValueChange={(next) => void handleToggleChapterAlerts(next)}
                  accessibilityLabel="Toggle new chapter alerts"
                />
              }
            />
            {chapterAlertsEnabled ? (
              <ListItem
                icon={Check}
                title="Check now"
                subtitle="Look for new chapters right away"
                trailing={
                  <ListAction
                    label={checkingChapters ? 'Checking…' : 'Check'}
                    accessibilityLabel="Check for new chapters now"
                    onPress={() => void handleCheckChaptersNow()}
                  />
                }
              />
            ) : null}
          </ListSection>
        ) : null}

        <ListSection title="Storage">
          <ListItem
            icon={HardDrive}
            title="Cached data"
            subtitle={
              cacheCount === 0
                ? 'Nothing cached right now'
                : `${cacheCount} cached ${cacheCount === 1 ? 'response' : 'responses'}${
                    cacheBytes > 0 ? ` · ${formatBytes(cacheBytes)}` : ''
                  }`
            }
            trailing={
              cacheCount > 0 ? (
                <ListAction
                  label="Clear"
                  accessibilityLabel="Clear cached data"
                  onPress={() => void handleClearCache()}
                />
              ) : undefined
            }
          />
        </ListSection>

        {Platform.OS !== 'web' ? (
          <ListSection
            title="Local auto-scan folders"
            footer="InkShelf remembers read permission for each folder so you can rescan multiple Comics directories for new .cbz archives anytime."
          >
            {watchedFolders.map((folder) => (
              <ListItem
                key={folder.uri}
                icon={FolderOpen}
                title={folder.name}
                subtitle="Auto-scan folder"
                trailing={
                  <View className="flex-row items-center gap-xs">
                    <ListAction
                      label={scanningFolderUri === folder.uri ? 'Scanning…' : 'Scan'}
                      accessibilityLabel={`Rescan ${folder.name}`}
                      onPress={() => void handleRescanWatchedFolders(folder.uri)}
                    />
                    <IconButton
                      icon={Trash2}
                      size={18}
                      accessibilityLabel={`Remove ${folder.name}`}
                      onPress={() => handleRemoveWatchedFolder(folder.uri, folder.name)}
                    />
                  </View>
                }
              />
            ))}
            <ListItem
              icon={Plus}
              title="Add auto-scan folder"
              subtitle="Pick a Comics or Manga directory"
              trailing={
                <ListAction
                  label={scanningFolderUri === 'all' ? 'Scanning…' : 'Add'}
                  accessibilityLabel="Add auto-scan folder"
                  onPress={() => void handleAddWatchedFolder()}
                />
              }
            />
            {watchedFolders.length > 0 ? (
              <ListItem
                icon={RefreshCcw}
                title="Rescan all folders"
                subtitle={`${watchedFolders.length} ${watchedFolders.length === 1 ? 'folder' : 'folders'} configured`}
                trailing={
                  <ListAction
                    label={scanningFolderUri === 'all' ? 'Scanning…' : 'Rescan'}
                    accessibilityLabel="Rescan all auto-scan folders"
                    onPress={() => void handleRescanWatchedFolders()}
                  />
                }
              />
            ) : null}
          </ListSection>
        ) : null}

        <ListSection
          title="Backup & sync"
          footer="Reading status, progress, and lists sync automatically across devices with the same API key. Use JSON backup to move bookmarks, favorites, history, app and reader settings, gallery favorites, new chapter alerts, local series mappings, and your list of downloaded chapters (which can be downloaded again after import)."
        >
          <ListItem
            icon={Download}
            title="Export JSON backup"
            subtitle="Bookmarks, history, app and reader settings, gallery favorites, download list"
            onPress={() => void handleExportBackup()}
            trailing={
              <ListAction
                label={backupBusy ? 'Working…' : 'Export'}
                accessibilityLabel="Export JSON backup"
                onPress={() => void handleExportBackup()}
              />
            }
          />
          <ListItem
            icon={FolderOpen}
            title="Import JSON backup"
            subtitle="Restore or merge a backup file from another device"
            onPress={() => void handleImportBackup()}
            trailing={
              <ListAction
                label={backupBusy ? 'Working…' : 'Import'}
                accessibilityLabel="Import JSON backup"
                onPress={() => void handleImportBackup()}
              />
            }
          />
          <ListItem
            icon={Download}
            title="Export Kotatsu backup (.bk.zip)"
            subtitle="Sync reading history & bookmarks into Kotatsu / Kotatsu-Redo"
            onPress={() => void handleExportKotatsu()}
            trailing={
              <ListAction
                label={backupBusy ? 'Working…' : 'Export'}
                accessibilityLabel="Export Kotatsu backup"
                onPress={() => void handleExportKotatsu()}
              />
            }
          />
          <ListItem
            icon={FolderOpen}
            title="Import Kotatsu backup (.bk.zip)"
            subtitle="Merge reading history & bookmarks exported from Kotatsu"
            onPress={() => void handleImportKotatsu()}
            trailing={
              <ListAction
                label={backupBusy ? 'Working…' : 'Import'}
                accessibilityLabel="Import Kotatsu backup"
                onPress={() => void handleImportKotatsu()}
              />
            }
          />
        </ListSection>

        <ListSection title="Account & security">
          <ListItem
            icon={Lock}
            title="Biometric app lock"
            subtitle={
              biometricSupported
                ? 'Require Face ID, Touch ID, or fingerprint on launch'
                : 'Not configured on this device'
            }
            trailing={
              <Switch
                value={biometricLockEnabled}
                onValueChange={(next) => void handleToggleBiometricLock(next)}
                disabled={!biometricSupported && !biometricLockEnabled}
                accessibilityLabel="Toggle biometric app lock"
              />
            }
          />
          <ListItem
            icon={KeyRound}
            title="Personal API key"
            subtitle={maskedKey || 'Not available'}
          />
          <ListItem
            icon={LogOut}
            tone="destructive"
            title="Disconnect account"
            subtitle="Sign out and remove the key from this device"
            onPress={handleRevokeKey}
            chevron={false}
          />
        </ListSection>

        <ListSection title="About">
          <ListItem
            icon={Info}
            tone="muted"
            title="Version"
            trailing={
              <Text className="text-caption text-muted">
                v{appVersion} · SDK {sdkVersion}
              </Text>
            }
          />
          <ListItem
            icon={Globe}
            tone="muted"
            title="Database API"
            subtitle={
              apiInfo.version
                ? `v${apiInfo.version} · open the API docs`
                : apiInfo.isError
                  ? 'Version unavailable · open the API docs'
                  : 'Checking version…'
            }
            accessibilityRole="link"
            onPress={() => void Linking.openURL(apiInfo.docsUrl)}
          />
          <ListItem
            icon={ExternalLink}
            tone="muted"
            title="Official website"
            accessibilityRole="link"
            onPress={() => void Linking.openURL('https://pornhwadb.com')}
          />
          <ListItem
            icon={Shield}
            tone="muted"
            title="Privacy policy"
            accessibilityRole="link"
            onPress={() => void Linking.openURL('https://pornhwadb.com/privacy')}
          />
        </ListSection>
      </ScrollView>
    </Screen>
  );
}
