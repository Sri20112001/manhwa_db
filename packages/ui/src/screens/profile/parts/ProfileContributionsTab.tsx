import { Pressable, Text, View } from 'react-native';
import { useRouter } from 'expo-router';

import { useUserContributions } from '@manhwa/logic/hooks/useProfile';
import { EmptyState } from '@manhwa/ui/components/feedback/EmptyState';
import { Award } from '@manhwa/ui/icons';

import { LoadMoreButton, TabSkeleton } from './TabStates';

export function ProfileContributionsTab({ uid }: { uid: string }) {
  const router = useRouter();
  const { contributions, isPending, hasNextPage, fetchNextPage } = useUserContributions(uid);

  return (
    <View className="gap-md">
      {isPending && contributions.length === 0 ? (
        <TabSkeleton />
      ) : contributions.length === 0 ? (
        <EmptyState
          icon={Award}
          title="No contributions"
          description="No community contributions on record."
        />
      ) : (
        <>
          {contributions.map((c) => (
            <Pressable
              key={c.eventId}
              accessibilityRole="button"
              accessibilityLabel={`${c.type} contribution to ${c.title}`}
              onPress={() => router.push(`/series/${c.slug}`)}
              className="flex-row items-center justify-between gap-md rounded-md border border-border bg-card p-md active:bg-elevated"
            >
              <View className="flex-1 gap-xs">
                <Text className="text-caption font-inter-semibold text-primary">
                  {c.type === 'edit' ? 'EDIT' : 'NEW SERIES'}
                </Text>
                <Text className="text-body font-inter-semibold text-foreground">{c.title}</Text>
              </View>
              {c.createdAt ? (
                <Text className="text-caption text-muted">
                  {new Date(c.createdAt).toLocaleDateString()}
                </Text>
              ) : null}
            </Pressable>
          ))}
          <LoadMoreButton hasNextPage={hasNextPage} fetchNextPage={fetchNextPage} />
        </>
      )}
    </View>
  );
}
