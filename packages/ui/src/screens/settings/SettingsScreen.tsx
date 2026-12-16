import { useEffect, useState } from 'react';
import { Alert, Linking, Pressable, ScrollView, Text, View } from 'react-native';
import { useQueryClient } from '@tanstack/react-query';
import Constants from 'expo-constants';
import {
  ArrowLeft,
  Check,
  Download,
  ExternalLink,
  HardDrive,
  Image as ImageIcon,
  Info,
  KeyRound,
  LogOut,
  Shield,
} from '@manhwa/ui/icons';

import { cacheEntryCount, clearCache } from '@manhwa/api/cache';
import { asyncStoragePersister } from '@manhwa/logic/query/persistence';
import {
  downloadsSupported,
  galleryLocationLabel,
  gallerySupported,
  openGallery,
  useDownloadsStore,
} from '@manhwa/logic/downloads';
import { estimateCacheBytes } from '@manhwa/shared/lib/storage';
import { formatBytes } from '@manhwa/shared/lib/format';
import { disconnectAccount } from '@manhwa/logic/usecases/connectAccount';
import { useRootStore } from '@manhwa/logic/store';
import { useSafeBack } from '@manhwa/shared/lib/navigation';
import { loadApiKey, maskApiKey, peekApiKey } from '@manhwa/shared/lib/secure';
import type { AccentColor, TextSize, ThemeMode } from '@manhwa/shared/types/filters';
import { Avatar } from '@manhwa/ui/components/primitives/Avatar';
import { GlassHeader } from '@manhwa/ui/components/layout/GlassHeader';
import { ListAction, ListItem, ListSection } from '@manhwa/ui/components/layout/ListGroup';
import { IconButton } from '@manhwa/ui/components/primitives/IconButton';
import { Screen } from '@manhwa/ui/components/layout/Screen';
import { Segmented } from '@manhwa/ui/components/primitives/Segmented';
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
  const setThemeMode = useRootStore((state) => state.setThemeMode);
  const setTextSize = useRootStore((state) => state.setTextSize);
  const setAccentColor = useRootStore((state) => state.setAccentColor);
  const pushToast = useRootStore((state) => state.pushToast);

  const downloads = useDownloadsStore((state) => state.items);
  const downloadCount = Object.keys(downloads).length;
  const downloadBytes = Object.values(downloads).reduce((sum, item) => sum + item.bytes, 0);

  const [cacheCount, setCacheCount] = useState(() => cacheEntryCount());
  const [cacheBytes, setCacheBytes] = useState(0);
  const [maskedKey, setMaskedKey] = useState(() => maskApiKey(peekApiKey()));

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
              gallerySupported
                ? 'Every downloaded chapter is copied automatically to your phone gallery, in a "WaifuDB - Series" album. Nothing to save by hand.'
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

        <ListSection title="Account & security">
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
