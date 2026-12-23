import { Linking, Pressable, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { ArrowLeft, BookOpen, ExternalLink } from '@manhwa/ui/icons';

import { useCreator, useCreatorWorks } from '@manhwa/logic/hooks/useCreators';
import { CoverGrid } from '@manhwa/ui/components/cover/CoverGrid';
import { EmptyState } from '@manhwa/ui/components/feedback/EmptyState';
import { ErrorState } from '@manhwa/ui/components/feedback/ErrorState';
import { Skeleton } from '@manhwa/ui/components/feedback/Skeleton';
import { GlassHeader } from '@manhwa/ui/components/layout/GlassHeader';
import { Screen } from '@manhwa/ui/components/layout/Screen';
import { Chip } from '@manhwa/ui/components/primitives/Chip';
import { IconButton } from '@manhwa/ui/components/primitives/IconButton';
import { useThemeColors } from '@manhwa/ui/theme/ThemeProvider';

/** A creator's profile (GET /creators/{id}) and their series (GET /pornhwa?creatorId=). */
export function CreatorDetailScreen({ id }: { id: number }) {
  const router = useRouter();
  const colors = useThemeColors();
  const creator = useCreator(id);
  const works = useCreatorWorks(id);
  const data = creator.data;

  const header = (
    <View className="gap-md px-sm pb-lg pt-sm">
      {creator.isPending ? (
        <View className="gap-sm">
          <Skeleton className="h-7 w-48" />
          <Skeleton className="h-4 w-32" />
        </View>
      ) : creator.isError || !data ? (
        <ErrorState
          error={creator.error}
          title="Could not load creator"
          description="This creator is unavailable right now."
          onRetry={() => void creator.refetch()}
        />
      ) : (
        <>
          <View className="gap-xs">
            <Text className="text-h1 font-inter-bold text-foreground">{data.name}</Text>
            <Text className="text-caption text-muted">
              {[
                data.roles.map((r) => (r === 'author' ? 'Author' : 'Artist')).join(' · '),
                data.totalWorks != null
                  ? `${data.totalWorks} ${data.totalWorks === 1 ? 'work' : 'works'}`
                  : null,
              ]
                .filter(Boolean)
                .join(' · ')}
            </Text>
          </View>
          {data.aliases.length > 0 ? (
            <View className="gap-xs">
              <Text className="text-overline font-inter-semibold text-muted">ALSO KNOWN AS</Text>
              <View className="flex-row flex-wrap gap-xs">
                {data.aliases.map((alias) => (
                  <Chip key={alias} label={alias} tone="soft" />
                ))}
              </View>
            </View>
          ) : null}
          {data.socialLinks.length > 0 ? (
            <View className="gap-sm">
              {data.socialLinks.map((link) => (
                <Pressable
                  key={link.url}
                  accessibilityRole="link"
                  accessibilityLabel={link.label || link.platform}
                  onPress={() => void Linking.openURL(link.url)}
                  className="flex-row items-center justify-between rounded-md border border-border bg-card px-md py-sm active:bg-elevated"
                >
                  <Text className="text-body text-foreground">{link.label || link.platform}</Text>
                  <ExternalLink size={16} color={colors.muted} />
                </Pressable>
              ))}
            </View>
          ) : null}
        </>
      )}
      <Text className="mt-sm text-h3 font-inter-bold text-foreground">
        Series{works.total != null ? ` (${works.total})` : ''}
      </Text>
    </View>
  );

  return (
    <Screen edges={['top']}>
      <GlassHeader
        edge={false}
        left={<IconButton icon={ArrowLeft} accessibilityLabel="Back" onPress={() => router.back()} />}
        title={data?.name ?? 'Creator'}
      />
      <CoverGrid
        items={works.series}
        onPressItem={(series) => router.push(`/series/${series.slug}`)}
        onEndReached={() => {
          if (works.hasNextPage && !works.isFetchingNextPage) works.fetchNextPage();
        }}
        showSkeletons={works.isPending || works.isFetchingNextPage}
        ListHeaderComponent={header}
        ListEmptyComponent={
          works.isPending ? null : works.isError ? (
            <ErrorState error={works.error} title="Could not load series" description="Try again in a moment." />
          ) : (
            <EmptyState icon={BookOpen} title="No series" description="No series credit this creator yet." />
          )
        }
      />
    </Screen>
  );
}
