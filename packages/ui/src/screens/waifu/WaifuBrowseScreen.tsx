import { useMemo, useState } from 'react';
import { Linking, Pressable, ScrollView, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { FlashList } from '@shopify/flash-list';

import { searchWaifus, WAIFU_SITE, waifuIndex } from '@manhwa/logic/waifudb';
import { useSafeBack } from '@manhwa/shared/lib/navigation';
import { LogoMark } from '@manhwa/ui/components/brand/LogoMark';
import { EmptyState } from '@manhwa/ui/components/feedback/EmptyState';
import { GlassHeader } from '@manhwa/ui/components/layout/GlassHeader';
import { Screen } from '@manhwa/ui/components/layout/Screen';
import { IconButton } from '@manhwa/ui/components/primitives/IconButton';
import { Input } from '@manhwa/ui/components/primitives/Input';
import { WaifuImage } from '@manhwa/ui/components/waifu/WaifuImage';
import { useThemeColors } from '@manhwa/ui/theme/ThemeProvider';
import {
  ArrowLeft,
  ChevronRight,
  ExternalLink,
  Image as ImageIcon,
  Search,
  Sparkles,
  Users,
} from '@manhwa/ui/icons';

function ToonCard({ slug }: { slug: string }) {
  const router = useRouter();
  const colors = useThemeColors();
  const toon = waifuIndex.toons.find((item) => item.slug === slug);
  if (!toon) return null;
  const cover = toon.characters.find((character) => character.images.length > 0)?.images[0] ?? null;
  const images = toon.characters.reduce((sum, character) => sum + character.images.length, 0);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${toon.title}, ${toon.characters.length} characters`}
      onPress={() => router.push(`/waifus/${toon.slug}`)}
      className="flex-1 p-xs active:opacity-80"
    >
      <View className="overflow-hidden rounded-lg border border-border bg-card">
        <View className="bg-elevated">
          {cover ? (
            <WaifuImage path={cover} width={384} style={{ width: '100%', aspectRatio: 3 / 4 }} />
          ) : (
            <View className="items-center justify-center" style={{ aspectRatio: 3 / 4 }}>
              <ImageIcon size={28} color={colors.muted} />
            </View>
          )}
        </View>
        <View className="gap-0.5 p-sm">
          <Text numberOfLines={2} className="font-inter-semibold text-callout text-foreground">
            {toon.title}
          </Text>
          <View className="flex-row items-center gap-xs">
            <Users size={11} color={colors.muted} />
            <Text className="text-caption text-muted">
              {toon.characters.length} {toon.characters.length === 1 ? 'character' : 'characters'}
              {images > 0 ? ` · ${images} images` : ''}
            </Text>
          </View>
        </View>
      </View>
    </Pressable>
  );
}

interface WaifuBrowseScreenProps {
  /** When rendered as a tab, skip the back button. */
  embedded?: boolean;
}

export function WaifuBrowseScreen({ embedded = false }: WaifuBrowseScreenProps) {
  const router = useRouter();
  const colors = useThemeColors();
  const { goBack } = useSafeBack();
  const [query, setQuery] = useState('');

  const results = useMemo(() => searchWaifus(query), [query]);
  const searching = query.trim().length >= 2;

  return (
    <Screen edges={['top']}>
      <GlassHeader
        edge={false}
        left={
          !embedded && router.canGoBack() ? (
            <IconButton icon={ArrowLeft} accessibilityLabel="Go back" onPress={goBack} />
          ) : embedded ? (
            <LogoMark size={26} />
          ) : undefined
        }
        title="WaifuDB"
        right={
          <IconButton
            icon={ExternalLink}
            accessibilityLabel="Open WaifuDB in the browser"
            onPress={() => void Linking.openURL(WAIFU_SITE)}
          />
        }
      />

      <View className="gap-sm border-b border-border px-lg py-sm">
        <Input
          placeholder="Search characters or toons..."
          value={query}
          onChangeText={setQuery}
          leadingIcon={Search}
          accessibilityLabel="Search WaifuDB"
        />
      </View>

      {searching ? (
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerClassName="gap-lg p-lg pb-3xl"
        >
          {results.toons.length === 0 && results.characters.length === 0 ? (
            <EmptyState
              icon={Search}
              title="Nothing found"
              description={`No toon or character matches "${query.trim()}".`}
            />
          ) : null}

          {results.toons.length > 0 ? (
            <View className="gap-sm">
              <Text className="font-inter-semibold text-overline text-muted">
                TOONS ({results.toons.length})
              </Text>
              {results.toons.map((toon) => (
                <Pressable
                  key={toon.slug}
                  accessibilityRole="button"
                  accessibilityLabel={toon.title}
                  onPress={() => router.push(`/waifus/${toon.slug}`)}
                  className="flex-row items-center gap-md rounded-md border border-border bg-card p-sm active:bg-elevated"
                >
                  {toon.characters[0]?.images[0] ? (
                    <WaifuImage
                      path={toon.characters[0].images[0]}
                      width={128}
                      style={{ width: 44, height: 56, borderRadius: 8 }}
                    />
                  ) : null}
                  <View className="flex-1">
                    <Text className="font-inter-semibold text-body text-foreground">
                      {toon.title}
                    </Text>
                    <Text className="text-caption text-muted">
                      {toon.characters.length} characters
                    </Text>
                  </View>
                  <ChevronRight size={18} color={colors.muted} />
                </Pressable>
              ))}
            </View>
          ) : null}

          {results.characters.length > 0 ? (
            <View className="gap-sm">
              <Text className="font-inter-semibold text-overline text-muted">
                CHARACTERS ({results.characters.length})
              </Text>
              {results.characters.map(({ toon, character }) => (
                <Pressable
                  key={character.id}
                  accessibilityRole="button"
                  accessibilityLabel={`${character.name} from ${toon.title}`}
                  onPress={() => router.push(`/waifu/${character.id}`)}
                  className="flex-row items-center gap-md rounded-md border border-border bg-card p-sm active:bg-elevated"
                >
                  {character.images[0] ? (
                    <WaifuImage
                      path={character.images[0]}
                      width={128}
                      style={{ width: 44, height: 44, borderRadius: 22 }}
                    />
                  ) : null}
                  <View className="flex-1">
                    <Text className="font-inter-semibold text-body text-foreground">
                      {character.name}
                    </Text>
                    <Text className="text-caption text-muted" numberOfLines={1}>
                      {toon.title}
                    </Text>
                  </View>
                  <ChevronRight size={18} color={colors.muted} />
                </Pressable>
              ))}
            </View>
          ) : null}

          <Pressable
            accessibilityRole="link"
            onPress={() => void Linking.openURL(`${WAIFU_SITE}/browse`)}
            className="flex-row items-center justify-center gap-xs py-md"
          >
            <Text className="font-inter-semibold text-caption text-primary">
              Open the full WaifuDB website
            </Text>
            <ExternalLink size={13} color={colors.primary} />
          </Pressable>
        </ScrollView>
      ) : (
        <FlashList
          data={waifuIndex.toons}
          numColumns={2}
          keyExtractor={(item) => item.slug}
          renderItem={({ item }) => <ToonCard slug={item.slug} />}
          ListHeaderComponent={
            <View className="gap-md px-xs pb-md pt-md">
              <View className="flex-row items-center gap-md rounded-lg border border-border bg-card p-lg">
                <View className="h-12 w-12 items-center justify-center rounded-md bg-primary/15">
                  <Sparkles size={22} color={colors.primary} />
                </View>
                <View className="flex-1 gap-0.5">
                  <Text className="font-inter-bold text-h3 text-foreground">
                    Every character, curated
                  </Text>
                  <Text className="text-caption text-muted">
                    {waifuIndex.characterCount.toLocaleString()} characters ·{' '}
                    {waifuIndex.imageCount.toLocaleString()} images across{' '}
                    {waifuIndex.toonCount.toLocaleString()} toons
                  </Text>
                </View>
              </View>
            </View>
          }
          contentContainerStyle={{ paddingHorizontal: 8, paddingBottom: 32 }}
          showsVerticalScrollIndicator={false}
        />
      )}
    </Screen>
  );
}
