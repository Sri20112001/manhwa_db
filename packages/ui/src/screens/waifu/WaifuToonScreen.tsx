import { Linking, Pressable, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { FlashList } from '@shopify/flash-list';

import { getWaifuToon, waifuToonUrl } from '@manhwa/logic/waifudb';
import { useCrossAppNav } from '@manhwa/shared/lib/crossApp';
import { useSafeBack } from '@manhwa/shared/lib/navigation';
import { EmptyState } from '@manhwa/ui/components/feedback/EmptyState';
import { GlassHeader } from '@manhwa/ui/components/layout/GlassHeader';
import { Screen } from '@manhwa/ui/components/layout/Screen';
import { IconButton } from '@manhwa/ui/components/primitives/IconButton';
import { WaifuImage } from '@manhwa/ui/components/waifu/WaifuImage';
import { useThemeColors } from '@manhwa/ui/theme/ThemeProvider';
import { ArrowLeft, ChevronRight, ExternalLink, Sparkles, Users } from '@manhwa/ui/icons';

function CharacterCard({
  id,
  name,
  image,
  imageCount,
}: {
  id: number;
  name: string;
  image: string | null;
  imageCount: number;
}) {
  const router = useRouter();
  const colors = useThemeColors();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${name}, ${imageCount} images`}
      onPress={() => router.push(`/waifu/${id}`)}
      className="flex-1 p-xs active:opacity-80"
    >
      <View className="overflow-hidden rounded-lg border border-border bg-card">
        {image ? (
          <WaifuImage path={image} width={384} style={{ width: '100%', aspectRatio: 3 / 4 }} />
        ) : (
          <View
            className="items-center justify-center bg-elevated"
            style={{ width: '100%', aspectRatio: 3 / 4 }}
          >
            <Users size={26} color={colors.muted} />
          </View>
        )}
        <View className="gap-0.5 p-sm">
          <Text numberOfLines={1} className="font-inter-semibold text-callout text-foreground">
            {name}
          </Text>
          <Text className="text-caption text-muted">
            {imageCount > 0 ? `${imageCount} images` : 'Art coming soon'}
          </Text>
        </View>
      </View>
    </Pressable>
  );
}

export function WaifuToonScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const { goBack } = useSafeBack('/waifus');
  const { openSeriesInfo } = useCrossAppNav();
  const colors = useThemeColors();
  const toon = getWaifuToon(slug ?? '');
  const images = toon?.characters.reduce((sum, character) => sum + character.images.length, 0) ?? 0;

  return (
    <Screen edges={['top']}>
      <GlassHeader
        edge={false}
        left={<IconButton icon={ArrowLeft} accessibilityLabel="Go back" onPress={goBack} />}
        title={toon?.title ?? 'Toon'}
        right={
          <IconButton
            icon={ExternalLink}
            accessibilityLabel="Open this toon on WaifuDB"
            onPress={() => {
              if (toon) void Linking.openURL(waifuToonUrl(toon.slug));
            }}
          />
        }
      />

      {!toon ? (
        <View className="flex-1 items-center justify-center p-xl">
          <EmptyState
            icon={Sparkles}
            title="Toon not found"
            description="This toon is not in the WaifuDB index yet. Re-run the index script to refresh it."
          />
        </View>
      ) : (
        <FlashList
          data={toon.characters}
          numColumns={2}
          keyExtractor={(item) => String(item.id)}
          renderItem={({ item }) => (
            <CharacterCard
              id={item.id}
              name={item.name}
              image={item.images[0] ?? null}
              imageCount={item.images.length}
            />
          )}
          ListHeaderComponent={
            <View className="gap-md px-xs pb-md pt-md">
              <View className="gap-sm rounded-lg border border-border bg-card p-lg">
                <Text className="font-inter-bold text-h2 text-foreground">{toon.title}</Text>
                <Text className="text-caption text-muted">
                  {toon.characters.length} characters · {images} images
                </Text>
                {toon.pornhwaSlug ? (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Open the series in the catalogue"
                    onPress={() => openSeriesInfo(toon.pornhwaSlug as string)}
                    className="mt-xs flex-row items-center justify-between rounded-md border border-border bg-elevated px-md py-sm active:opacity-80"
                  >
                    <Text className="font-inter-semibold text-caption text-primary">
                      Open series in WaifuDB
                    </Text>
                    <ChevronRight size={16} color={colors.primary} />
                  </Pressable>
                ) : null}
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
