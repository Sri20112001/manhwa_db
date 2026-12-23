import { useState } from 'react';
import { Linking, Pressable, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import {
  ArrowRight,
  ExternalLink,
  Eye,
  EyeOff,
  FolderOpen,
  KeyRound,
  X,
} from '@manhwa/ui/icons';

import { useValidateKey } from '@manhwa/logic/hooks/useValidateKey';
import { useRootStore } from '@manhwa/logic/store';
import { forgetSavedAccount, switchSavedAccount } from '@manhwa/logic/usecases/connectAccount';
import { LogoMark } from '@manhwa/ui/components/brand/LogoMark';
import { ScreenScroll } from '@manhwa/ui/components/layout/Screen';
import { Avatar } from '@manhwa/ui/components/primitives/Avatar';
import { Button } from '@manhwa/ui/components/primitives/Button';
import { IconButton } from '@manhwa/ui/components/primitives/IconButton';
import { Input } from '@manhwa/ui/components/primitives/Input';
import { useThemeColors } from '@manhwa/ui/theme/ThemeProvider';

const KEY_PORTAL_URL = 'https://pornhwadb.com/profile?tab=settings&section=developer';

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
    <ScreenScroll contentClassName="flex-grow justify-center px-lg py-xl">
      <View className="mx-auto w-full max-w-md gap-xl">
        {/* Brand Header */}
        <View className="items-center gap-sm pt-md">
          <LogoMark size={68} />
          <Text className="font-inter-bold text-h1 text-foreground">InkShelf</Text>
          <Text className="text-center text-body text-muted">
            Paste your key to sign in.
          </Text>
        </View>

        {/* Saved Accounts Quick Switch */}
        {savedAccounts.length > 0 ? (
          <View className="gap-xs">
            <Text className="text-[11px] font-inter-semibold uppercase tracking-wider text-muted">
              Saved Accounts
            </Text>
            <View className="overflow-hidden rounded border border-border bg-card">
              {savedAccounts.map((acc, idx) => (
                <View
                  key={acc.uid}
                  className={`flex-row items-center gap-md px-md py-sm ${
                    idx < savedAccounts.length - 1 ? 'border-b border-border/70' : ''
                  }`}
                >
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Sign in as ${acc.username}`}
                    onPress={() => void handleSignInSaved(acc.uid)}
                    disabled={isValidating}
                    className="flex-1 flex-row items-center gap-md py-1 active:opacity-75"
                  >
                    <Avatar name={acc.username} size={36} />
                    <View className="flex-1">
                      <Text className="font-inter-semibold text-body text-foreground">
                        {acc.username}
                      </Text>
                      <Text className="font-mono text-micro text-muted">{acc.maskedKey}</Text>
                    </View>
                    <ArrowRight size={16} color={colors.foreground} />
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
          </View>
        ) : null}

        {/* API Key Sign-In Card */}
        <View className="gap-md rounded border border-border bg-card p-lg">
          <View className="flex-row items-center justify-between">
            <Text className="text-[11px] font-inter-semibold uppercase tracking-wider text-muted">
              API Key
            </Text>
            <Pressable
              accessibilityRole="link"
              accessibilityLabel="Get key on pornhwadb.com"
              onPress={openKeyPortal}
              className="flex-row items-center gap-1 py-0.5 active:opacity-75"
            >
              <Text className="font-inter-medium text-caption text-foreground underline">
                Get key on pornhwadb.com
              </Text>
              <ExternalLink size={12} color={colors.foreground} />
            </Pressable>
          </View>

          <Input
            placeholder="Paste your API key"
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

          {error ? (
            <Text className="font-inter-semibold text-caption text-destructive">{error}</Text>
          ) : null}

          <Button
            label="Sign in"
            trailingIcon={ArrowRight}
            onPress={handleValidate}
            loading={isValidating}
            disabled={!apiKey.trim() || isValidating}
            fullWidth
          />
        </View>

        {/* Offline Local Library Entry */}
        <View className="gap-sm">
          <View className="flex-row items-center gap-md">
            <View className="h-px flex-1 bg-border" />
            <Text className="text-[10px] font-inter-semibold uppercase tracking-widest text-muted">
              Or
            </Text>
            <View className="h-px flex-1 bg-border" />
          </View>

          <Button
            label="Open Local Library"
            variant="secondary"
            icon={FolderOpen}
            onPress={() => router.push('/local')}
            fullWidth
          />
        </View>
      </View>
    </ScreenScroll>
  );
}
