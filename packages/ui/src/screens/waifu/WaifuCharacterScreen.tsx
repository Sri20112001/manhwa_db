import { useState } from 'react';
import { Linking, Pressable, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { FlashList } from '@shopify/flash-list';

import { getWaifuCharacter, waifuCharacterUrl } from '@manhwa/logic/waifudb';
import { useSafeBack } from '@manhwa/shared/lib/navigation';
import { EmptyState } from '@manhwa/ui/components/feedback/EmptyState';
import { GlassHeader } from '@manhwa/ui/components/layout/GlassHeader';
import { Screen } from '@manhwa/ui/components/layout/Screen';
import { Button } from '@manhwa/ui/components/primitives/Button';
import { IconButton } from '@manhwa/ui/components/primitives/IconButton';
import { WaifuImage } from '@manhwa/ui/components/waifu/WaifuImage';
import { WaifuLightbox } from '@manhwa/ui/components/waifu/WaifuLightbox';
import { useThemeColors } from '@manhwa/ui/theme/ThemeProvider';
import { ArrowLeft, ChevronRight, ExternalLink, Image as ImageIcon } from '@manhwa/ui/icons';

export function WaifuCharacterScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { goBack } = useSafeBack('/waifus');
  const [viewerIndex, setViewerIndex] = useState<number | null>(null);
  const colors = useThemeColors();

  const ref = getWaifuCharacter(Number(id));
  const character = ref?.character;
  const toon = ref?.toon;

  return (
    <Screen edges={['top']}>
      <GlassHeader
        edge={false}
        left={<IconButton icon={ArrowLeft} accessibilityLabel="Go back" onPress={goBack} />}
        title={character?.name ?? 'Character'}
        right={
          <IconButton
            icon={ExternalLink}
            accessibilityLabel="Open this character on WaifuDB"
            onPress={() => {
              if (character) void Linking.openURL(waifuCharacterUrl(character.id));
            }}
          />
        }
      />

      {!character || !toon ? (
        <View className="flex-1 items-center justify-center p-xl">
          <EmptyState
            icon={ImageIcon}
            title="Character not found"
            description="This character is not in the WaifuDB index yet."
          />
        </View>
      ) : (
        <>
          <FlashList
            data={character.images}
            numColumns={2}
            keyExtractor={(item, index) => `${index}:${item}`}
            renderItem={({ item, index }) => (
              <Pressable
                accessibilityRole="imagebutton"
                accessibilityLabel={`${character.name} artwork ${index + 1}`}
                onPress={() => setViewerIndex(index)}
                className="flex-1 p-xs active:opacity-80"
              >
                <View className="overflow-hidden rounded-lg border border-border bg-elevated">
                  <WaifuImage
                    path={item}
                    width={384}
                    style={{ width: '100%', aspectRatio: 3 / 4 }}
                  />
                </View>
              </Pressable>
            )}
            ListHeaderComponent={
              <View className="gap-md px-xs pb-md pt-md">
                <View className="gap-sm rounded-lg border border-border bg-card p-lg">
                  <Text className="font-inter-bold text-h2 text-foreground">{character.name}</Text>

                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Open ${toon.title}`}
                    onPress={() => router.push(`/waifus/${toon.slug}`)}
                    className="flex-row items-center justify-between rounded-md border border-border bg-elevated px-md py-sm active:opacity-80"
                  >
                    <View className="flex-1">
                      <Text className="font-inter-semibold text-overline text-muted">TOON</Text>
                      <Text
                        className="font-inter-semibold text-body text-foreground"
                        numberOfLines={1}
                      >
                        {toon.title}
                      </Text>
                    </View>
                    <ChevronRight size={16} color={colors.muted} />
                  </Pressable>

                  {character.description ? (
                    <Text className="text-body leading-6 text-muted">{character.description}</Text>
                  ) : null}

                  <Text className="text-caption text-muted">
                    {character.images.length} {character.images.length === 1 ? 'image' : 'images'}{' '}
                    curated on WaifuDB
                  </Text>

                  <Button
                    label="Open on WaifuDB"
                    variant="outline"
                    size="sm"
                    icon={ExternalLink}
                    fullWidth
                    onPress={() => void Linking.openURL(waifuCharacterUrl(character.id))}
                  />
                </View>

                {character.images.length === 0 ? (
                  <EmptyState
                    icon={ImageIcon}
                    title="No artwork yet"
                    description="This character is listed but has no images on file."
                  />
                ) : null}
              </View>
            }
            contentContainerStyle={{ paddingHorizontal: 8, paddingBottom: 32 }}
            showsVerticalScrollIndicator={false}
          />

          <WaifuLightbox
            images={character.images}
            initialIndex={viewerIndex ?? 0}
            visible={viewerIndex !== null}
            onClose={() => setViewerIndex(null)}
          />
        </>
      )}
    </Screen>
  );
}
