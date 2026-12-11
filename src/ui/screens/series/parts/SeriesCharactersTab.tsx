import { Pressable, Text, View } from 'react-native';
import { useRouter } from 'expo-router';

import { useSeriesCharacters } from '@/logic/hooks/useSeries';
import { EmptyState } from '@/ui/components/feedback/EmptyState';
import { ErrorState } from '@/ui/components/feedback/ErrorState';
import { SkeletonSeriesRow } from '@/ui/components/feedback/Skeleton';
import { Avatar } from '@/ui/components/primitives/Avatar';
import { ChevronRight, Users } from '@/ui/icons';

export function SeriesCharactersTab({ slug }: { slug: string }) {
  const router = useRouter();
  const { items, isPending, isError } = useSeriesCharacters(slug, true);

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
          <Text className="text-caption font-inter-medium uppercase tracking-wider text-muted-foreground">
            Cast &amp; Characters
          </Text>
        </View>
        <View className="rounded-full border border-border bg-elevated px-sm py-0.5">
          <Text className="text-[11px] font-inter-semibold text-foreground">
            {items.length}
          </Text>
        </View>
      </View>

      {/* Tactile Uiverse Character Cards */}
      {items.map((char, index) => (
        <Pressable
          key={char.id}
          accessibilityRole="button"
          accessibilityLabel={char.name}
          onPress={() => router.push(`/character/${char.id}`)}
          className="group overflow-hidden rounded-2xl border border-border bg-card shadow-sm transition-transform active:scale-[0.985] active:border-primary/40 active:bg-elevated"
        >
          <View className="flex-row items-center gap-md p-md">
            {/* Layered Medallion Avatar Frame */}
            <View className="relative items-center justify-center rounded-2xl border border-primary/20 bg-elevated p-1 shadow-xs">
              <Avatar uri={char.image} name={char.name} size={52} />
              <View className="absolute -bottom-1 -right-1 rounded-md border border-border bg-card px-1.5 py-0.5">
                <Text className="text-[9px] font-inter-semibold text-muted-foreground">
                  #{String(index + 1).padStart(2, '0')}
                </Text>
              </View>
            </View>

            {/* Character Identity & Role Pill */}
            <View className="flex-1 gap-xs">
              <Text
                numberOfLines={1}
                className="text-h3 font-inter-semibold tracking-tight text-foreground"
              >
                {char.name}
              </Text>

              {char.role ? (
                <View className="self-start rounded-full border border-primary/25 bg-primary/10 px-2.5 py-0.5">
                  <Text
                    numberOfLines={1}
                    className="text-[11px] font-inter-medium text-primary"
                  >
                    {char.role}
                  </Text>
                </View>
              ) : (
                <Text className="text-caption text-muted-foreground">
                  Character Profile
                </Text>
              )}
            </View>

            {/* Tactile Action Cue Pill */}
            <View className="h-8 w-8 items-center justify-center rounded-full border border-border bg-elevated">
              <ChevronRight size={16} className="text-muted-foreground" />
            </View>
          </View>
        </Pressable>
      ))}
    </View>
  );
}