import { useState } from 'react';
import { Alert, Linking, Pressable, ScrollView, Text, View } from 'react-native';
import Constants from 'expo-constants';
import {
  ArrowLeft,
  Check,
  Download,
  ExternalLink,
  FolderOpen,
  HardDrive,
  Info,
  KeyRound,
  LogOut,
  Shield,
} from '@/ui/icons';

import { cacheEntryCount, clearCache } from '@/api/cache';
import {
  downloadsSupported,
  phoneFolderLabel,
  phoneFolderNeedsPicking,
  phoneStorageSupported,
  pickPhoneFolder,
  useDownloadsStore,
} from '@/logic/downloads';
import { formatBytes } from '@/shared/lib/format';
import { disconnectAccount } from '@/logic/usecases/connectAccount';
import { useRootStore } from '@/logic/store';
import { useSafeBack } from '@/shared/lib/navigation';
import type { AccentColor, TextSize, ThemeMode } from '@/shared/types/filters';
import { Avatar } from '@/ui/components/primitives/Avatar';
import { GlassHeader } from '@/ui/components/layout/GlassHeader';
import { ListAction, ListItem, ListSection } from '@/ui/components/layout/ListGroup';
import { IconButton } from '@/ui/components/primitives/IconButton';
import { Screen } from '@/ui/components/layout/Screen';
import { Segmented } from '@/ui/components/primitives/Segmented';
import { Switch } from '@/ui/components/primitives/Switch';
import { ACCENT_PALETTES } from '@/ui/theme/tokens';
import { useThemeColors } from '@/ui/theme/ThemeProvider';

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
  const themeColors = useThemeColors();

  const uid = useRootStore((state) => state.uid);
  const username = useRootStore((state) => state.username);
  const themeMode = useRootStore((state) => state.themeMode);
  const textSize = useRootStore((state) => state.textSize);
  const accentColor = useRootStore((state) => state.accentColor);
  const setThemeMode = useRootStore((state) => state.setThemeMode);
  const setTextSize = useRootStore((state) => state.setTextSize);
  const setAccentColor = useRootStore((state) => state.setAccentColor);
  const pushToast = useRootStore((state) => state.pushToast);

  const downloads = useDownloadsStore((state) => state.items);
  const downloadCount = Object.keys(downloads).length;
  const downloadBytes = Object.values(downloads).reduce((sum, item) => sum + item.bytes, 0);
  const saveToPhone = useDownloadsStore((state) => state.saveToPhone);
  const setSaveToPhone = useDownloadsStore((state) => state.setSaveToPhone);
  const phoneFolderUri = useDownloadsStore((state) => state.phoneFolderUri);
  const folderLabel = phoneFolderLabel(phoneFolderUri);

  const handleSaveToPhone = (value: boolean) => {
    setSaveToPhone(value);
    if (value && phoneFolderNeedsPicking && !phoneFolderUri) void pickPhoneFolder();
  };

  const [cacheCount, setCacheCount] = useState(() => cacheEntryCount());

  const appVersion = Constants.expoConfig?.version ?? '1.0.0';
  const sdkVersion = Constants.expoConfig?.sdkVersion ?? '—';

  const handleClearCache = () => {
    clearCache();
    setCacheCount(cacheEntryCount());
    pushToast('Cache cleared', 'success');
  };

  const handleRevokeKey = () => {
    Alert.alert('Disconnect account?', 'This signs you out and removes your API key from this device.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Disconnect',
        style: 'destructive',
        onPress: async () => {
          await disconnectAccount();
          router.replace('/(auth)/onboarding');
        },
      },
    ]);
  };

  return (
    <Screen edges={['top']}>
      <GlassHeader
        edge={false}
        left={<IconButton icon={ArrowLeft} accessibilityLabel="Back" onPress={goBack} />}
        title="Settings"
      />

      <ScrollView showsVerticalScrollIndicator={false} contentContainerClassName="gap-xl p-lg pb-3xl">
        {/* Profile card */}
        <View className="flex-row items-center gap-md rounded-lg border border-border bg-card p-lg">
          <Avatar name={username ?? 'User'} size={56} />
          <View className="flex-1 gap-0.5">
            <Text className="text-h3 font-inter-bold text-foreground" numberOfLines={1}>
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

        <ListSection title="Appearance">
          <Field label="Theme">
            <Segmented
              options={[
                { label: 'Dark', value: 'dark' },
                { label: 'AMOLED', value: 'amoled' },
                { label: 'Light', value: 'light' },
              ]}
              value={themeMode}
              onChange={(val) => setThemeMode(val as ThemeMode)}
            />
          </Field>
          <Field label="Accent colour" value={ACCENT_PALETTES[accentColor]?.label ?? accentColor}>
            <View className="flex-row flex-wrap justify-between gap-y-md">
              {(Object.keys(ACCENT_PALETTES) as AccentColor[]).map((key) => {
                const palette = ACCENT_PALETTES[key];
                const isSelected = accentColor === key;
                return (
                  <Pressable
                    key={key}
                    onPress={() => setAccentColor(key)}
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
            <Segmented
              options={[
                { label: 'Compact', value: 'compact' },
                { label: 'Default', value: 'default' },
                { label: 'Large', value: 'large' },
              ]}
              value={textSize}
              onChange={(val) => setTextSize(val as TextSize)}
            />
          </Field>
        </ListSection>

        {downloadsSupported ? (
          <ListSection
            title="Downloads"
            footer={
              phoneStorageSupported
                ? 'Phone copies are plain images in ManhwaDB/Series/Chapter folders, so they stay even if you remove them from the app.'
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
            {phoneStorageSupported ? (
              <ListItem
                icon={FolderOpen}
                title="Also save to phone"
                subtitle="Keep a copy in your phone's storage"
                trailing={
                  <Switch
                    value={saveToPhone}
                    onValueChange={handleSaveToPhone}
                    accessibilityLabel="Save downloaded chapters to phone storage"
                  />
                }
              />
            ) : null}
            {phoneStorageSupported && saveToPhone ? (
              <ListItem
                icon={HardDrive}
                tone="muted"
                title="Folder"
                subtitle={folderLabel ?? 'Not chosen yet'}
                trailing={
                  phoneFolderNeedsPicking ? (
                    <ListAction
                      label={phoneFolderUri ? 'Change' : 'Choose'}
                      accessibilityLabel={phoneFolderUri ? 'Change download folder' : 'Choose download folder'}
                      onPress={() => void pickPhoneFolder()}
                    />
                  ) : undefined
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
                : `${cacheCount} cached ${cacheCount === 1 ? 'response' : 'responses'}`
            }
            trailing={
              cacheCount > 0 ? (
                <ListAction label="Clear" accessibilityLabel="Clear cached data" onPress={handleClearCache} />
              ) : undefined
            }
          />
        </ListSection>

        <ListSection title="Account & security">
          <ListItem icon={KeyRound} title="Personal API key" subtitle="phdb_live_••••••••••••" />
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
