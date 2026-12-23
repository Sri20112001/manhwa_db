import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { FlashList } from '@shopify/flash-list';
import { ArrowLeft, ChevronRight, Users } from '@manhwa/ui/icons';

import { useUserFollows } from '@manhwa/logic/hooks/useProfile';
import { EmptyState } from '@manhwa/ui/components/feedback/EmptyState';
import { ErrorState } from '@manhwa/ui/components/feedback/ErrorState';
import { SkeletonSeriesRow } from '@manhwa/ui/components/feedback/Skeleton';
import { GlassHeader } from '@manhwa/ui/components/layout/GlassHeader';
import { Screen } from '@manhwa/ui/components/layout/Screen';
import { Avatar } from '@manhwa/ui/components/primitives/Avatar';
import { IconButton } from '@manhwa/ui/components/primitives/IconButton';
import { Segmented } from '@manhwa/ui/components/primitives/Segmented';
import { useThemeColors } from '@manhwa/ui/theme/ThemeProvider';

export type FollowMode = 'followers' | 'following';

/** A user's followers or the people they follow (GET /u/{uid}/followers|following). */
export function FollowsScreen({ uid, initialMode }: { uid: string; initialMode: FollowMode }) {
  const router = useRouter();
  const colors = useThemeColors();
  const [mode, setMode] = useState<FollowMode>(initialMode);
  const follows = useUserFollows(uid, mode);

  return (
    <Screen edges={['top']}>
      <GlassHeader
        edge={false}
        left={<IconButton icon={ArrowLeft} accessibilityLabel="Back" onPress={() => router.back()} />}
        title={mode === 'followers' ? 'Followers' : 'Following'}
      />
      <View className="border-b border-border px-lg py-sm">
        <Segmented<FollowMode>
          options={[
            { label: 'Followers', value: 'followers' },
            { label: 'Following', value: 'following' },
          ]}
          value={mode}
          onChange={setMode}
        />
      </View>

      {follows.isPending && follows.users.length === 0 ? (
        <View className="gap-md p-lg">
          <SkeletonSeriesRow />
          <SkeletonSeriesRow />
        </View>
      ) : follows.isError && follows.users.length === 0 ? (
        <View className="flex-1 items-center justify-center p-xl">
          <ErrorState
            error={follows.error}
            title="Could not load people"
            description="Check your connection and try again."
            onRetry={follows.refetch}
          />
        </View>
      ) : (
        <FlashList
          data={follows.users}
          keyExtractor={(user) => user.uid}
          refreshing={follows.isRefetching}
          onRefresh={follows.refetch}
          contentContainerStyle={{ paddingBottom: 24 }}
          ListEmptyComponent={
            <EmptyState
              icon={Users}
              title={mode === 'followers' ? 'No followers yet' : 'Not following anyone'}
            />
          }
          renderItem={({ item }) => (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={item.username}
              onPress={() => router.push(`/u/${encodeURIComponent(item.uid)}`)}
              className="flex-row items-center gap-md border-b border-border px-lg py-md active:bg-elevated"
            >
              <Avatar uri={item.avatarImage} name={item.username} size={40} />
              <View className="flex-1">
                <Text className="text-body font-inter-semibold text-foreground" numberOfLines={1}>
                  {item.username}
                </Text>
                {item.bio ? (
                  <Text className="text-caption text-muted" numberOfLines={1}>
                    {item.bio}
                  </Text>
                ) : null}
              </View>
              <ChevronRight size={16} color={colors.muted} />
            </Pressable>
          )}
          onEndReached={() => {
            if (follows.hasNextPage && !follows.isFetchingNextPage) follows.fetchNextPage();
          }}
        />
      )}
    </Screen>
  );
}
