import { Pressable, Text, View } from 'react-native';
import { useRouter } from 'expo-router';

import { useSeriesCharacters } from '@manhwa/logic/hooks/useSeries';
import { findWaifuCharacterForSeries, getWaifuToonByPornhwaId } from '@manhwa/logic/waifudb';
import { EmptyState } from '@manhwa/ui/components/feedback/EmptyState';
import { ErrorState } from '@manhwa/ui/components/feedback/ErrorState';
import { SkeletonSeriesRow } from '@manhwa/ui/components/feedback/Skeleton';
import { Avatar } from '@manhwa/ui/components/primitives/Avatar';
import { WaifuImage } from '@manhwa/ui/components/waifu/WaifuImage';
import { ChevronRight, Sparkles, Users } from '@manhwa/ui/icons';

interface SeriesCharactersTabProps {
  slug: string;
  /** Catalogue id, used to find the matching WaifuDB toon. */
  pornhwaId?: number | null;
}

export function SeriesCharactersTab({ slug, pornhwaId }: SeriesCharactersTabProps) {
  const router = useRouter();
  const { items, isPending, isError } = useSeriesCharacters(slug, true);
  const waifuToon = pornhwaId ? getWaifuToonByPornhwaId(pornhwaId) : null;

  if (isPending) {
    return (
      <View className="gap-md">
        <SkeletonSeriesRow />
        <SkeletonSeriesRow />
        <SkeletonSeriesRow />
      </View>
    );
  }
  if (isError) {
    return (
      <ErrorState
        title="Could not load characters"
        description="Failed to retrieve character profiles."
      />
    );
  }
  if (items.length === 0) {
    return (
      <EmptyState
        icon={Users}
        title="No characters"
        description="No character profiles documented for this series."
      />
    );
  }

  return (
    <View className="gap-md">
      {/* Compact Roster Header Pill */}
      <View className="flex-row items-center justify-between px-xs">
        <View className="flex-row items-center gap-xs">
          <Users size={14} className="text-primary" />
          <Text className="text-muted-foreground font-inter-medium text-caption uppercase tracking-wider">
            Cast &amp; Characters
          </Text>
        </View>
        <View className="flex-row items-center gap-xs">
          {waifuToon ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Open ${waifuToon.title} artwork on WaifuDB`}
              onPress={() => router.push(`/waifus/${waifuToon.slug}`)}
              className="flex-row items-center gap-xs rounded-full border border-primary/30 bg-primary/10 px-sm py-0.5 active:opacity-70"
            >
              <Sparkles size={11} className="text-primary" />
              <Text className="font-inter-semibold text-[11px] text-primary">WaifuDB</Text>
            </Pressable>
          ) : null}
          <View className="rounded-full border border-border bg-elevated px-sm py-0.5">
            <Text className="font-inter-semibold text-[11px] text-foreground">{items.length}</Text>
          </View>
        </View>
      </View>

      {/* Tactile Uiverse Character Cards */}
      {items.map((char, index) => {
        const art = findWaifuCharacterForSeries(pornhwaId, char.name);
        const artCount = art?.character.images.length ?? 0;
        const artImage = art?.character.images[0];

        return (
          <Pressable
            key={char.id}
            accessibilityRole="button"
            accessibilityLabel={char.name}
            onPress={() => router.push(`/character/${char.id}`)}
            className="group overflow-hidden rounded-2xl border border-border bg-card shadow-sm transition-transform active:scale-[0.985] active:border-primary/40 active:bg-elevated"
          >
            <View className="flex-row items-center gap-md p-md">
              {/* Layered Medallion Avatar Frame */}
              <View className="shadow-xs relative items-center justify-center rounded-2xl border border-primary/20 bg-elevated p-1">
                {artImage ? (
                  <WaifuImage
                    path={artImage}
                    width={128}
                    style={{ width: 52, height: 52, borderRadius: 10 }}
                  />
                ) : (
                  <Avatar uri={char.image} name={char.name} size={52} />
                )}
                <View className="absolute -bottom-1 -right-1 rounded-md border border-border bg-card px-1.5 py-0.5">
                  <Text className="text-muted-foreground font-inter-semibold text-[9px]">
                    #{String(index + 1).padStart(2, '0')}
                  </Text>
                </View>
              </View>

              {/* Character Identity & Role Pill */}
              <View className="flex-1 gap-xs">
                <Text
                  numberOfLines={1}
                  className="font-inter-semibold text-h3 tracking-tight text-foreground"
                >
                  {char.name}
                </Text>

                {char.role ? (
                  <View className="self-start rounded-full border border-primary/25 bg-primary/10 px-2.5 py-0.5">
                    <Text numberOfLines={1} className="font-inter-medium text-[11px] text-primary">
                      {char.role}
                    </Text>
                  </View>
                ) : (
                  <Text className="text-muted-foreground text-caption">Character Profile</Text>
                )}
              </View>

              {/* Tactile Action Cue Pill */}
              <View className="flex-row items-center gap-xs">
                {artCount > 0 ? (
                  <View className="flex-row items-center gap-1 rounded-full bg-elevated px-2 py-0.5">
                    <Sparkles size={10} className="text-primary" />
                    <Text className="text-muted-foreground font-inter-semibold text-[10px]">
                      {artCount}
                    </Text>
                  </View>
                ) : null}
                <View className="h-8 w-8 items-center justify-center rounded-full border border-border bg-elevated">
                  <ChevronRight size={16} className="text-muted-foreground" />
                </View>
              </View>
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}
