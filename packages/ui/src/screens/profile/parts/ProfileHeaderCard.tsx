import { Pressable, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Bookmark, CalendarClock, Download, History, type LucideIcon } from '@manhwa/ui/icons';

import { downloadsSupported, useDownloadsStore } from '@manhwa/logic/downloads';
import { useBookmarks } from '@manhwa/logic/hooks/useBookmarks';
import { useRootStore } from '@manhwa/logic/store';
import type { Profile } from '@manhwa/shared/types/models';
import { Avatar } from '@manhwa/ui/components/primitives/Avatar';
import { useThemeColors } from '@manhwa/ui/theme/ThemeProvider';

interface ProfileHeaderCardProps {
  profile: Profile | null;
  displayName: string;
  contributionsCount: number;
  isMe: boolean;
}

function Stat({ value, label, onPress }: { value: number; label: string; onPress?: () => void }) {
  return (
    <Pressable
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={`${value} ${label}`}
      onPress={onPress}
      disabled={!onPress}
      className="flex-1 items-center gap-0.5 rounded-md py-xs active:bg-elevated"
    >
      <Text className="font-inter-bold text-h2 text-foreground">{value}</Text>
      <Text className="text-micro text-muted">{label}</Text>
    </Pressable>
  );
}

function QuickShortcutCard({
  icon: Icon,
  label,
  count,
  href,
  accessibilityLabel,
}: {
  icon: LucideIcon;
  label: string;
  count: number;
  href: '/bookmarks' | '/history' | '/downloads';
  accessibilityLabel: string;
}) {
  const router = useRouter();
  const colors = useThemeColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={() => router.push(href)}
      className="flex-1 gap-xs rounded-2xl border border-border bg-card p-md active:bg-elevated"
    >
      <View className="flex-row items-center justify-between">
        <View className="h-9 w-9 items-center justify-center rounded-xl bg-primary-soft">
          <Icon size={17} color={colors.primary} />
        </View>
        <View className="rounded-full bg-elevated px-2 py-0.5">
          <Text className="font-inter-bold text-micro text-foreground">{count}</Text>
        </View>
      </View>
      <Text numberOfLines={1} className="mt-xs font-inter-semibold text-caption text-foreground">
        {label}
      </Text>
    </Pressable>
  );
}

export function ProfileHeaderCard({
  profile,
  displayName,
  contributionsCount,
  isMe,
}: ProfileHeaderCardProps) {
  const router = useRouter();
  const colors = useThemeColors();
  const { total: bookmarkTotal } = useBookmarks();
  const historyCount = useRootStore((state) => state.readingHistory.length);
  const downloadCount = useDownloadsStore((state) => Object.keys(state.items).length);

  return (
    <View className="gap-md px-lg pt-md">
      {/* Framed Hero Identity Card */}
      <View className="gap-md rounded-2xl border border-border bg-card p-lg">
        <View className="flex-row items-center gap-md">
          <View className="rounded-full border-2 border-primary p-0.5">
            <Avatar uri={profile?.avatarImage} name={displayName} size={68} />
          </View>

          <View className="flex-1 gap-xs">
            <View className="flex-row flex-wrap items-center gap-xs">
              <Text numberOfLines={1} className="font-inter-bold text-h2 text-foreground">
                {displayName}
              </Text>
              {profile?.isEditor ? (
                <View className="rounded-full bg-primary-soft px-2.5 py-0.5">
                  <Text className="font-inter-bold text-overline text-primary">Editor</Text>
                </View>
              ) : null}
            </View>

            {profile?.createdAt ? (
              <View className="flex-row items-center gap-xs">
                <CalendarClock size={13} color={colors.muted} />
                <Text className="text-caption text-muted">
                  Member since {new Date(profile.createdAt).getFullYear()}
                </Text>
              </View>
            ) : null}
          </View>
        </View>

        {profile?.bio ? (
          <Text className="text-body leading-5 text-muted">{profile.bio}</Text>
        ) : null}

        <View className="flex-row items-center border-t border-border/60 pt-md">
          <Stat
            value={profile?.followingCount ?? 0}
            label="Following"
            onPress={
              profile?.uid
                ? () => router.push(`/follows/${encodeURIComponent(profile.uid)}?mode=following`)
                : undefined
            }
          />
          <View className="h-7 w-px bg-border" />
          <Stat
            value={profile?.followerCount ?? 0}
            label="Followers"
            onPress={
              profile?.uid
                ? () => router.push(`/follows/${encodeURIComponent(profile.uid)}?mode=followers`)
                : undefined
            }
          />
          <View className="h-7 w-px bg-border" />
          <Stat value={contributionsCount} label="Contributions" />
        </View>
      </View>

      {/* Quick Access Bento Row */}
      {isMe ? (
        <View className="flex-row gap-sm">
          <QuickShortcutCard
            icon={Bookmark}
            label="Bookmarks"
            count={bookmarkTotal}
            href="/bookmarks"
            accessibilityLabel={`View bookmarked chapters, ${bookmarkTotal} saved`}
          />
          <QuickShortcutCard
            icon={History}
            label="History"
            count={historyCount}
            href="/history"
            accessibilityLabel={`View reading history, ${historyCount} chapters`}
          />
          {downloadsSupported ? (
            <QuickShortcutCard
              icon={Download}
              label="Downloads"
              count={downloadCount}
              href="/downloads"
              accessibilityLabel={`View downloaded chapters, ${downloadCount} saved`}
            />
          ) : null}
        </View>
      ) : null}
    </View>
  );
}
