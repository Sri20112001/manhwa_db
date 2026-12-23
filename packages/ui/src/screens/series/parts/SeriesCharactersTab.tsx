import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Image as ExpoImage } from 'expo-image';
import { useRouter } from 'expo-router';
import { ChevronRight, LayoutGrid, List, Users } from '@manhwa/ui/icons';

import { useSeriesCharacters } from '@manhwa/logic/hooks/useSeries';
import { hapticSelection } from '@manhwa/shared/lib/haptics';
import { remoteImage } from '@manhwa/shared/lib/images';
import { EmptyState } from '@manhwa/ui/components/feedback/EmptyState';
import { ErrorState } from '@manhwa/ui/components/feedback/ErrorState';
import { SkeletonSeriesRow } from '@manhwa/ui/components/feedback/Skeleton';
import { Avatar } from '@manhwa/ui/components/primitives/Avatar';
import { IconButton } from '@manhwa/ui/components/primitives/IconButton';
import { useThemeColors } from '@manhwa/ui/theme/ThemeProvider';

interface SeriesCharactersTabProps {
  slug: string;
}

export function SeriesCharactersTab({ slug }: SeriesCharactersTabProps) {
  const router = useRouter();
  const colors = useThemeColors();
  const { items, isPending, isError, error } = useSeriesCharacters(slug, true);
  const [viewMode, setViewMode] = useState<'card' | 'list'>('card');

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
        error={error}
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

  const handleViewChange = (next: 'card' | 'list') => {
    if (next === viewMode) return;
    hapticSelection();
    setViewMode(next);
  };

  return (
    <View className="gap-md">
      {/* Header with Cast count & Card/List toggle */}
      <View className="px-xs flex-row items-center justify-between">
        <View className="gap-xs flex-row items-center">
          <Users size={15} color={colors.primary} />
          <Text className="font-inter-semibold text-caption text-muted">
            Cast &amp; characters
          </Text>
          <View className="border-border bg-elevated px-sm rounded-full border py-0.5">
            <Text className="font-inter-semibold text-foreground text-[11px]">{items.length}</Text>
          </View>
        </View>

        <View className="gap-xs flex-row items-center">
          <IconButton
            icon={LayoutGrid}
            size={18}
            variant={viewMode === 'card' ? 'primary-soft' : 'plain'}
            accessibilityLabel="Card view"
            onPress={() => handleViewChange('card')}
          />
          <IconButton
            icon={List}
            size={18}
            variant={viewMode === 'list' ? 'primary-soft' : 'plain'}
            accessibilityLabel="List view"
            onPress={() => handleViewChange('list')}
          />
        </View>
      </View>

      {viewMode === 'card' ? (
        <View className="gap-y-md flex-row flex-wrap justify-between">
          {items.map((char, index) => (
            <Pressable
              key={char.id}
              accessibilityRole="button"
              accessibilityLabel={char.name}
              onPress={() => router.push(`/character/${char.id}`)}
              className="border-border bg-card w-[48%] overflow-hidden rounded-2xl border active:opacity-85"
            >
              <View className="bg-elevated relative w-full" style={{ aspectRatio: 2 / 3 }}>
                {char.image ? (
                  <ExpoImage
                    className="object-top"
                    {...remoteImage(char.image)}
                    style={{ width: '100%', height: '100%' }}
                    contentFit="cover"
                    contentPosition="top"
                  />
                ) : (
                  <View className="flex-1 items-center justify-center">
                    <Users size={28} color={colors.muted} />
                  </View>
                )}
                <View className="left-sm top-sm absolute rounded-full bg-black/75 px-2 py-0.5">
                  <Text className="font-inter-bold text-overline text-white">
                    #{String(index + 1).padStart(2, '0')}
                  </Text>
                </View>
              </View>

              <View className="gap-xs p-md">
                <Text numberOfLines={1} className="font-inter-semibold text-body text-foreground">
                  {char.name}
                </Text>
                {char.role ? (
                  <View className="bg-primary/15 self-start rounded-full px-2.5 py-0.5">
                    <Text
                      numberOfLines={1}
                      className="font-inter-medium text-overline text-primary"
                    >
                      {char.role}
                    </Text>
                  </View>
                ) : (
                  <Text className="text-overline text-muted">Profile</Text>
                )}
              </View>
            </Pressable>
          ))}
        </View>
      ) : (
        <View className="border-border bg-card overflow-hidden rounded-2xl border">
          {items.map((char, index) => (
            <Pressable
              key={char.id}
              accessibilityRole="button"
              accessibilityLabel={char.name}
              onPress={() => router.push(`/character/${char.id}`)}
              className={`gap-md px-lg py-md active:bg-elevated/60 flex-row items-center ${
                index === items.length - 1 ? '' : 'border-border/60 border-b'
              }`}
            >
              <Avatar uri={char.image} name={char.name} size={46} />
              <View className="gap-xs flex-1">
                <Text numberOfLines={1} className="font-inter-semibold text-body text-foreground">
                  {char.name}
                </Text>
                {char.role ? (
                  <View className="bg-primary/15 self-start rounded-full px-2.5 py-0.5">
                    <Text
                      numberOfLines={1}
                      className="font-inter-medium text-overline text-primary"
                    >
                      {char.role}
                    </Text>
                  </View>
                ) : (
                  <Text className="text-caption text-muted">Character Profile</Text>
                )}
              </View>
              <ChevronRight size={18} color={colors.muted} />
            </Pressable>
          ))}
        </View>
      )}
    </View>
  );
}
