import { type ComponentRef, useRef, useState } from 'react';
import { ScrollView, Share, View } from 'react-native';
import { useRouter, useScrollToTop } from 'expo-router';
import { ArrowLeft, BarChart3, Bookmark, Settings, Share2 } from '@manhwa/ui/icons';

import { useBookmarks } from '@manhwa/logic/hooks/useBookmarks';
import { useMe, usePublicProfile } from '@manhwa/logic/hooks/useProfile';
import { useRootStore } from '@manhwa/logic/store';
import { hapticSelection } from '@manhwa/shared/lib/haptics';
import { ErrorState } from '@manhwa/ui/components/feedback/ErrorState';
import { Skeleton } from '@manhwa/ui/components/feedback/Skeleton';
import { GlassHeader } from '@manhwa/ui/components/layout/GlassHeader';
import { Screen } from '@manhwa/ui/components/layout/Screen';
import { Chip } from '@manhwa/ui/components/primitives/Chip';
import { useTabBarScroll } from '@manhwa/ui/components/layout/TabBarVisibility';
import { IconButton } from '@manhwa/ui/components/primitives/IconButton';

import { ProfileCharactersTab } from './parts/ProfileCharactersTab';
import { ProfileContributionsTab } from './parts/ProfileContributionsTab';
import { ProfileFavoritesTab } from './parts/ProfileFavoritesTab';
import { ProfileHeaderCard } from './parts/ProfileHeaderCard';
import { ProfileListsTab } from './parts/ProfileListsTab';
import { ProfileRatingsTab } from './parts/ProfileRatingsTab';
import { ProfileReviewsTab } from './parts/ProfileReviewsTab';
import { ProfileTrackingTab } from './parts/ProfileTrackingTab';

interface ProfileScreenProps {
  uid?: string;
}

const PROFILE_TABS = [
  { id: 'tracking', label: 'Tracking', meOnly: false },
  { id: 'favorites', label: 'Favorites', meOnly: true },
  { id: 'reviews', label: 'Reviews', meOnly: false },
  { id: 'ratings', label: 'Ratings', meOnly: false },
  { id: 'characters', label: 'Characters', meOnly: false },
  { id: 'lists', label: 'Lists', meOnly: false },
  { id: 'contributions', label: 'Contributions', meOnly: false },
] as const;

type ProfileTab = (typeof PROFILE_TABS)[number]['id'];

const TAB_CONTENT: Record<
  ProfileTab,
  (props: { uid: string; isMe: boolean }) => React.ReactElement
> = {
  tracking: ProfileTrackingTab,
  favorites: ProfileFavoritesTab,
  reviews: ProfileReviewsTab,
  ratings: ProfileRatingsTab,
  characters: ProfileCharactersTab,
  lists: ProfileListsTab,
  contributions: ProfileContributionsTab,
};

export function ProfileScreen({ uid }: ProfileScreenProps) {
  const router = useRouter();
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  useScrollToTop(scrollRef);
  const tabBar = useTabBarScroll();
  const currentUid = useRootStore((state) => state.uid);
  const currentUsername = useRootStore((state) => state.username);
  const [activeTab, setActiveTab] = useState<ProfileTab>('tracking');

  const isMe = !uid || uid === currentUid;
  const effectiveUid = uid || currentUid || '';

  const { total: bookmarkTotal } = useBookmarks();
  const meQuery = useMe();
  const publicProfile = usePublicProfile(effectiveUid);
  const profile = publicProfile.profile;

  const displayName =
    profile?.username ?? (isMe ? meQuery.data?.username ?? currentUsername : null) ?? 'Unknown user';

  const stats = publicProfile.stats;
  const contributionsCount = stats
    ? stats.seriesAdded +
      stats.editsApproved +
      stats.reviewsWritten +
      stats.ratingsGiven +
      stats.characterRatingsGiven +
      stats.characterReviewsWritten
    : 0;

  const handleShare = async () => {
    try {
      await Share.share({
        message: `${displayName} on InkShelf: https://pornhwadb.com/u/${effectiveUid}`,
      });
    } catch {
      // user dismissed the share sheet
    }
  };

  const TabContent = TAB_CONTENT[activeTab];

  return (
    <Screen edges={['top']}>
      <GlassHeader
        edge={false}
        left={
          !isMe ? (
            <IconButton icon={ArrowLeft} accessibilityLabel="Back" onPress={() => router.back()} />
          ) : null
        }
        title={isMe ? 'Profile' : displayName}
        right={
          <>
            {isMe ? (
              <IconButton
                icon={BarChart3}
                accessibilityLabel="Reading analytics"
                onPress={() => router.push('/analytics' as never)}
              />
            ) : null}
            {isMe ? (
              <IconButton
                icon={Bookmark}
                accessibilityLabel={`Bookmarked chapters${bookmarkTotal > 0 ? ` (${bookmarkTotal})` : ''}`}
                badge={bookmarkTotal > 0 ? bookmarkTotal : undefined}
                onPress={() => router.push('/bookmarks')}
              />
            ) : null}
            <IconButton icon={Share2} accessibilityLabel="Share profile" onPress={handleShare} />
            {isMe ? (
              <IconButton
                icon={Settings}
                accessibilityLabel="Settings"
                onPress={() => router.push('/settings')}
              />
            ) : null}
          </>
        }
      />

      <ScrollView
        ref={scrollRef}
        onScroll={tabBar.onScroll}
        scrollEventThrottle={16}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 48 + tabBar.bottomSpace }}
      >
        {publicProfile.isPending && !profile ? (
          <View className="items-center gap-md border-b border-border bg-card p-lg">
            <Skeleton className="h-24 w-24 rounded-full" />
            <Skeleton className="h-6 w-40" />
            <Skeleton className="h-4 w-32" />
            <Skeleton className="mt-sm h-20 w-full" />
          </View>
        ) : publicProfile.isError && !profile ? (
          <ErrorState
            error={publicProfile.error}
            title="Could not load profile"
            description="This profile is unavailable right now."
            onRetry={publicProfile.refetch}
          />
        ) : (
          <ProfileHeaderCard
            profile={profile}
            displayName={displayName}
            contributionsCount={contributionsCount}
            isMe={isMe}
          />
        )}

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerClassName="gap-xs px-lg pt-lg"
        >
          {PROFILE_TABS.filter((tab) => isMe || !tab.meOnly).map((tab) => (
            <Chip
              key={tab.id}
              label={tab.label}
              active={activeTab === tab.id}
              onPress={() => {
                if (activeTab === tab.id) return;
                hapticSelection();
                setActiveTab(tab.id);
              }}
            />
          ))}
        </ScrollView>

        <View className="p-lg">
          <TabContent uid={effectiveUid} isMe={isMe} />
        </View>
      </ScrollView>
    </Screen>
  );
}
