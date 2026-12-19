import { useState } from 'react';
import { Linking, Pressable, Text, View } from 'react-native';
import { useRouter } from 'expo-router';

import type { SeriesDetail } from '@manhwa/shared/types/models';
import { Chip } from '@manhwa/ui/components/primitives/Chip';
import { ExternalLink } from '@manhwa/ui/icons';
import { useThemeColors } from '@manhwa/ui/theme/ThemeProvider';

export function SeriesInfoTab({ series }: { series: SeriesDetail }) {
  const router = useRouter();
  const colors = useThemeColors();
  const [showFullSynopsis, setShowFullSynopsis] = useState(false);

  return (
    <View className="gap-xl">
      {series.description ? (
        <View className="gap-xs">
          <Text className="text-h3 font-inter-bold text-foreground">Synopsis</Text>
          <Text
            className="text-body leading-6 text-muted"
            numberOfLines={showFullSynopsis ? undefined : 3}
          >
            {series.description}
          </Text>
          {series.description.length > 150 ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={showFullSynopsis ? 'Read less' : 'Read more'}
              onPress={() => setShowFullSynopsis((v) => !v)}
              className="py-xs active:opacity-70"
            >
              <Text className="text-caption font-inter-semibold text-primary">
                {showFullSynopsis ? 'Show less' : 'Read more'}
              </Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}

      {series.creators.length > 0 ? (
        <View className="gap-xs">
          <Text className="text-h3 font-inter-bold text-foreground">Creators</Text>
          <View className="flex-row flex-wrap gap-sm">
            {series.creators.map((c, index) => (
              <Pressable
                key={`${c.id}-${c.role}-${index}`}
                accessibilityRole="button"
                accessibilityLabel={`${c.canonicalName}, ${c.role}`}
                disabled={!c.id}
                onPress={() => router.push(`/creators/${c.id}`)}
                className="rounded-md border border-border bg-card px-md py-xs active:bg-elevated"
              >
                <Text className="text-body font-inter-medium text-foreground">{c.canonicalName}</Text>
                <Text className="text-micro text-muted">{c.role}</Text>
              </Pressable>
            ))}
          </View>
        </View>
      ) : null}

      {series.genreTags.length > 0 ? (
        <View className="gap-xs">
          <Text className="text-h3 font-inter-bold text-foreground">Tags</Text>
          <View className="flex-row flex-wrap gap-xs">
            {series.genreTags.map((t) => (
              <Chip key={t} label={t} tone="soft" />
            ))}
          </View>
        </View>
      ) : null}

      {series.externalLinks.length > 0 ? (
        <View className="gap-xs">
          <Text className="text-h3 font-inter-bold text-foreground">Links</Text>
          <View className="gap-sm">
            {series.externalLinks.map((link) => (
              <Pressable
                key={link.url}
                accessibilityRole="link"
                accessibilityLabel={link.siteName}
                onPress={() => void Linking.openURL(link.url)}
                className="flex-row items-center justify-between rounded-md border border-border bg-card px-md py-sm active:bg-elevated"
              >
                <Text className="text-body text-foreground">{link.siteName}</Text>
                <ExternalLink size={16} color={colors.muted} />
              </Pressable>
            ))}
          </View>
        </View>
      ) : null}
    </View>
  );
}
