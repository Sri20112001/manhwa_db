import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useRouter } from 'expo-router';

import { useUserCharacterRatings, useUserCharacterReviews } from '@manhwa/logic/hooks/useProfile';
import type { UserCharacterOpinion } from '@manhwa/shared/types/models';
import { RatingStars } from '@manhwa/ui/components/domain/RatingStars';
import { EmptyState } from '@manhwa/ui/components/feedback/EmptyState';
import { Avatar } from '@manhwa/ui/components/primitives/Avatar';
import { Segmented } from '@manhwa/ui/components/primitives/Segmented';
import { Users } from '@manhwa/ui/icons';

import { LoadMoreButton, TabSkeleton } from './TabStates';

type Mode = 'ratings' | 'reviews';

function OpinionCard({ item, onPress }: { item: UserCharacterOpinion; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={item.characterName}
      onPress={onPress}
      className="gap-sm rounded-md border border-border bg-card p-md active:bg-elevated"
    >
      <View className="flex-row items-center gap-md">
        <Avatar uri={item.characterImage} name={item.characterName} size={40} />
        <View className="flex-1">
          <Text className="text-body font-inter-semibold text-foreground" numberOfLines={1}>
            {item.characterName}
          </Text>
          <Text className="text-caption text-muted" numberOfLines={1}>
            {item.pornhwaTitle}
          </Text>
        </View>
        {item.rating != null ? <RatingStars rating={item.rating} /> : null}
      </View>
      {item.reviewText ? <Text className="text-body text-muted">{item.reviewText}</Text> : null}
    </Pressable>
  );
}

/** Characters a user rated or reviewed (GET /u/{uid}/character-ratings|character-reviews). */
export function ProfileCharactersTab({ uid }: { uid: string }) {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>('ratings');
  const ratings = useUserCharacterRatings(uid, mode === 'ratings');
  const reviews = useUserCharacterReviews(uid, mode === 'reviews');
  const active = mode === 'ratings' ? ratings : reviews;

  return (
    <View className="gap-md">
      <Segmented<Mode>
        options={[
          { label: 'Ratings', value: 'ratings' },
          { label: 'Reviews', value: 'reviews' },
        ]}
        value={mode}
        onChange={setMode}
      />
      {active.isPending && active.items.length === 0 ? (
        <TabSkeleton />
      ) : active.items.length === 0 ? (
        <EmptyState
          icon={Users}
          title={mode === 'ratings' ? 'No character ratings' : 'No character reviews'}
          description="Nothing to show here yet."
        />
      ) : (
        <>
          {active.items.map((item) => (
            <OpinionCard
              key={`${mode}-${item.characterId}`}
              item={item}
              onPress={() => router.push(`/character/${item.characterId}`)}
            />
          ))}
          <LoadMoreButton hasNextPage={active.hasNextPage} fetchNextPage={active.fetchNextPage} />
        </>
      )}
    </View>
  );
}
