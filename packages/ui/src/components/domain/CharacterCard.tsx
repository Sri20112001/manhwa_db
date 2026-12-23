import { Pressable, Text, View } from 'react-native';
import { Image } from 'expo-image';

import { cn } from '@manhwa/shared/lib/cn';
import { remoteImage } from '@manhwa/shared/lib/images';
import type { Character } from '@manhwa/shared/types/models';

interface CharacterCardProps {
  character: Character;
  width?: number;
  onPress?: () => void;
  className?: string;
}

export function CharacterCard({ character, width, onPress, className }: CharacterCardProps) {
  const seriesTitle = character.series?.title ?? null;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={seriesTitle ? `${character.name}, from ${seriesTitle}` : character.name}
      onPress={onPress}
      disabled={!onPress}
      style={width ? { width } : undefined}
      className={cn(
        'overflow-hidden rounded-lg border border-border/80 bg-card active:opacity-85',
        className,
      )}
    >
      <View className="relative overflow-hidden bg-elevated">
        <Image
          {...remoteImage(character.image, 'portrait')}
          contentFit="cover"
          contentPosition="top"
          style={{ aspectRatio: 3 / 4, width: '100%' }}
          accessibilityIgnoresInvertColors
        />
        {character.role ? (
          <View className="absolute left-sm top-sm rounded-full bg-black/75 px-sm py-[2px]">
            <Text className="font-inter-semibold text-micro text-white">
              {character.role}
            </Text>
          </View>
        ) : null}
      </View>

      <View className="gap-0.5 p-sm">
        <Text className="font-inter-semibold text-callout leading-5 text-foreground" numberOfLines={2}>
          {character.name}
        </Text>

        {seriesTitle ? (
          <Text className="text-caption text-muted" numberOfLines={1}>
            {seriesTitle}
          </Text>
        ) : null}
      </View>
    </Pressable>
  );
}
