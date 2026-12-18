import { useState } from 'react';
import { Linking, Pressable, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { ArrowRight, ExternalLink, Eye, EyeOff, Info, KeyRound, ShieldCheck, X } from '@manhwa/ui/icons';

import { useValidateKey } from '@manhwa/logic/hooks/useValidateKey';
import { useRootStore } from '@manhwa/logic/store';
import { forgetSavedAccount, switchSavedAccount } from '@manhwa/logic/usecases/connectAccount';
import { LogoMark } from '@manhwa/ui/components/brand/LogoMark';
import { Avatar } from '@manhwa/ui/components/primitives/Avatar';
import { Button } from '@manhwa/ui/components/primitives/Button';
import { IconButton } from '@manhwa/ui/components/primitives/IconButton';
import { Input } from '@manhwa/ui/components/primitives/Input';
import { ScreenScroll } from '@manhwa/ui/components/layout/Screen';
import { useThemeColors } from '@manhwa/ui/theme/ThemeProvider';

const KEY_PORTAL_URL = 'https://pornhwadb.com/profile?tab=settings&section=developer';

const STEPS = [
  {
    title: 'Sign in on the website',
    description:
      'Use your email and password on the website. Your password is never entered in this app.',
  },
  {
    title: 'Create an API key',
    description:
      'Open Settings → Developer and create a key with catalogue:read, library:read and library:write.',
  },
  {
    title: 'Paste the key here',
    description: 'Your key starts with phdb_live_ and is stored securely on this device.',
  },
];

export function OnboardingScreen() {
  const router = useRouter();
  const colors = useThemeColors();
  const { validate, isValidating, error, clearError } = useValidateKey();
  const savedAccounts = useRootStore((state) => state.savedAccounts);
  const pushToast = useRootStore((state) => state.pushToast);
  const [apiKey, setApiKey] = useState('');
  const [showKey, setShowKey] = useState(false);

  const handleValidate = async () => {
    if (!apiKey.trim()) return;
    const ok = await validate(apiKey.trim());
    if (ok) {
      router.replace('/(tabs)');
    }
  };

  const handleSignInSaved = async (uid: string) => {
    const res = await switchSavedAccount(uid);
    if (res.ok) {
      router.replace('/(tabs)');
    } else {
      pushToast(res.error ?? 'Could not sign in with saved account', 'error');
    }
  };

  const openKeyPortal = () => {
    void Linking.openURL(KEY_PORTAL_URL);
  };

  return (
    <ScreenScroll contentClassName="flex-1 justify-center px-lg py-xl">
      <View className="items-center gap-md">
        <LogoMark size={96} />
        <Text className="font-inter-bold text-display text-foreground">InkShelf</Text>
        <View className="items-center gap-xs">
          <Text className="font-inter-bold text-h1 text-foreground">Connect your account</Text>
          <Text className="text-center text-body text-muted">
            InkShelf uses key-based sign-in for the catalogue. Sign in on the website once, create a
            key, then paste it below.
          </Text>
        </View>
      </View>

      {savedAccounts.length > 0 ? (
        <View className="mt-xl gap-sm">
          <Text className="font-inter-semibold text-caption text-muted">
            Saved accounts
          </Text>
          {savedAccounts.map((acc) => (
            <View
              key={acc.uid}
              className="flex-row items-center gap-md rounded-2xl border border-border bg-card p-md"
            >
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Sign in as ${acc.username}`}
                onPress={() => void handleSignInSaved(acc.uid)}
                disabled={isValidating}
                className="flex-1 flex-row items-center gap-md active:opacity-75"
              >
                <Avatar name={acc.username} size={40} />
                <View className="flex-1">
                  <Text className="font-inter-semibold text-body text-foreground">
                    {acc.username}
                  </Text>
                  <Text className="font-mono text-micro text-muted">{acc.maskedKey}</Text>
                </View>
                <ArrowRight size={16} color={colors.primary} />
              </Pressable>
              <IconButton
                icon={X}
                size={16}
                accessibilityLabel={`Forget ${acc.username}`}
                onPress={() => void forgetSavedAccount(acc.uid)}
              />
            </View>
          ))}
        </View>
      ) : null}

      <View className="mt-xl gap-sm">
        {STEPS.map((step, index) => (
          <View
            key={step.title}
            className="flex-row gap-md rounded-md border border-border bg-card p-md"
          >
            <View className="h-6 w-6 items-center justify-center rounded-full bg-elevated">
              <Text className="font-inter-semibold text-caption text-muted">{index + 1}</Text>
            </View>
            <View className="flex-1 gap-xs">
              <Text className="font-inter-semibold text-body text-foreground">{step.title}</Text>
              <Text className="text-caption text-muted">{step.description}</Text>
            </View>
          </View>
        ))}
      </View>

      <View className="mt-lg gap-md">
        <Button
          label="Open InkShelf to get a key"
          variant="outline"
          icon={ExternalLink}
          onPress={openKeyPortal}
          accessibilityHint="Opens the website where you can sign in and create an API key for InkShelf"
          fullWidth
        />

        <View className="gap-xs">
          <Text className="font-inter-semibold text-caption text-muted">API key</Text>
          <Input
            placeholder="phdb_live_................................"
            value={apiKey}
            onChangeText={(val) => {
              clearError();
              setApiKey(val);
            }}
            secureTextEntry={!showKey}
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="off"
            mono
            leadingIcon={KeyRound}
            accessibilityLabel="API Key"
            trailing={
              <IconButton
                icon={showKey ? EyeOff : Eye}
                accessibilityLabel={showKey ? 'Hide API key' : 'Show API key'}
                onPress={() => setShowKey((v) => !v)}
                size={18}
              />
            }
          />
        </View>

        {error ? (
          <Text className="font-inter-semibold text-caption text-destructive">{error}</Text>
        ) : null}

        <Button
          label="Connect account"
          trailingIcon={ArrowRight}
          onPress={handleValidate}
          loading={isValidating}
          disabled={!apiKey.trim() || isValidating}
          fullWidth
        />

        <View className="flex-row flex-wrap justify-center gap-sm">
          {['catalogue:read', 'library:read', 'library:write'].map((scope) => (
            <View
              key={scope}
              className="flex-row items-center gap-xs rounded-full border border-border bg-card px-md py-xs"
            >
              <ShieldCheck size={14} color={colors.primary} />
              <Text className="font-inter-medium text-caption text-muted">{scope}</Text>
            </View>
          ))}
        </View>
      </View>

      <View className="mt-2xl flex-row items-start justify-center gap-xs px-md">
        <Info size={14} color={colors.muted} style={{ marginTop: 2 }} />
        <Text className="flex-1 text-center text-micro text-muted">
          Email and password sign-in is only available on the website. The API has no login
          endpoint, so this app authenticates with your key alone.
        </Text>
      </View>
    </ScreenScroll>
  );
}
