import { Pressable, Text, View } from 'react-native';
import { useRouter } from 'expo-router';

import { downloadsSupported, useDownloadsStore } from '@manhwa/logic/downloads';
import { useBookmarks } from '@manhwa/logic/hooks/useBookmarks';
import { useRootStore } from '@manhwa/logic/store';
import type { Profile } from '@manhwa/shared/types/models';
import { Avatar } from '@manhwa/ui/components/primitives/Avatar';
import { Bookmark, CalendarClock, ChevronRight, Download, History, type LucideIcon } from '@manhwa/ui/icons';
import { useThemeColors } from '@manhwa/ui/theme/ThemeProvider';

interface ProfileHeaderCardProps {
  profile: Profile | null;
  displayName: string;
  contributionsCount: number;
  isMe: boolean;
}

function Stat({ value, label }: { value: number; label: string }) {
  return (
    <View className="items-center gap-xs">
      <Text className="text-h2 font-inter-bold text-foreground">{value}</Text>
      <Text className="text-caption text-muted">{label}</Text>
    </View>
  );
}

function ShortcutRow({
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
      className="w-full flex-row items-center justify-between rounded-md border border-border bg-card px-md py-sm active:bg-elevated"
    >
      <View className="flex-row items-center gap-sm">
        <Icon size={18} color={colors.primary} />
        <Text className="font-inter-semibold text-body text-foreground">{label}</Text>
      </View>
      <View className="flex-row items-center gap-xs">
        <View className="rounded-full bg-primary-soft px-sm py-[2px]">
          <Text className="font-inter-bold text-caption text-primary">{count}</Text>
        </View>
        <ChevronRight size={16} color={colors.muted} />
      </View>
    </Pressable>
  );
}

export function ProfileHeaderCard({
  profile,
  displayName,
  contributionsCount,
  isMe,
}: ProfileHeaderCardProps) {
  const colors = useThemeColors();
  const { total: bookmarkTotal } = useBookmarks();
  const historyCount = useRootStore((state) => state.readingHistory.length);
  const downloadCount = useDownloadsStore((state) => Object.keys(state.items).length);

  return (
    <View className="items-center gap-md border-b border-border bg-card p-lg">
      <View className="rounded-full border-2 border-primary p-1">
        <Avatar uri={profile?.avatarImage} name={displayName} size={88} />
      </View>

      <View className="flex-row items-center gap-sm">
        <Text className="text-h1 font-inter-bold text-foreground">{displayName}</Text>
        {profile?.isEditor ? (
          <View className="rounded-full bg-primary-soft px-sm py-xs">
            <Text className="text-caption font-inter-bold text-primary">Editor</Text>
          </View>
        ) : null}
      </View>

      {profile?.createdAt ? (
        <View className="flex-row items-center gap-xs">
          <CalendarClock size={14} color={colors.muted} />
          <Text className="text-caption text-muted">
            Member since {new Date(profile.createdAt).getFullYear()}
          </Text>
        </View>
      ) : null}

      {profile?.bio ? (
        <Text className="text-center text-body leading-5 text-muted">{profile.bio}</Text>
      ) : null}

      <View className="mt-sm w-full flex-row items-center justify-around rounded-md border border-border bg-background py-md">
        <Stat value={profile?.followingCount ?? 0} label="Following" />
        <View className="h-6 w-px bg-border" />
        <Stat value={profile?.followerCount ?? 0} label="Followers" />
        <View className="h-6 w-px bg-border" />
        <Stat value={contributionsCount} label="Contributions" />
      </View>

      {isMe ? (
        <View className="mt-sm w-full gap-sm">
          <ShortcutRow
            icon={Bookmark}
            label="Bookmarked Chapters"
            count={bookmarkTotal}
            href="/bookmarks"
            accessibilityLabel={`View bookmarked chapters, ${bookmarkTotal} saved`}
          />
          <ShortcutRow
            icon={History}
            label="Reading History"
            count={historyCount}
            href="/history"
            accessibilityLabel={`View reading history, ${historyCount} chapters`}
          />
          {downloadsSupported ? (
            <ShortcutRow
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
