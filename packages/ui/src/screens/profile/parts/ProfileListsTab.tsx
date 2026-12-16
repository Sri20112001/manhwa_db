import { Pressable, Text, View } from 'react-native';
import { useRouter } from 'expo-router';

import { useUserLists } from '@manhwa/logic/hooks/useProfile';
import { Collage } from '@manhwa/ui/components/cover/Collage';
import { EmptyState } from '@manhwa/ui/components/feedback/EmptyState';
import { Layers } from '@manhwa/ui/icons';

import { LoadMoreButton, TabSkeleton } from './TabStates';

export function ProfileListsTab({ uid }: { uid: string }) {
  const router = useRouter();
  const { lists, isPending, hasNextPage, fetchNextPage } = useUserLists(uid);

  return (
    <View className="gap-md">
      {isPending && lists.length === 0 ? (
        <TabSkeleton />
      ) : lists.length === 0 ? (
        <EmptyState icon={Layers} title="No lists" description="No public lists created by this user." />
      ) : (
        <>
          {lists.map((l) => (
            <Pressable
              key={l.slug}
              accessibilityRole="button"
              accessibilityLabel={l.title}
              onPress={() => router.push(`/lists/${l.username ?? 'user'}/${l.slug}`)}
              className="flex-row items-center gap-md rounded-md border border-border bg-card p-md active:bg-elevated"
            >
              <Collage images={l.coverImages} size={64} />
              <View className="flex-1 gap-xs">
                <Text className="text-body font-inter-semibold text-foreground" numberOfLines={1}>
                  {l.title}
                </Text>
                <Text className="text-caption text-muted">{l.itemCount} items</Text>
              </View>
            </Pressable>
          ))}
          <LoadMoreButton hasNextPage={hasNextPage} fetchNextPage={fetchNextPage} />
        </>
      )}
    </View>
  );
}
