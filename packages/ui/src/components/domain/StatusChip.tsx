import { Text, View } from 'react-native';

import { cn } from '@manhwa/shared/lib/cn';
import { PUBLICATION_STATUS_LABEL, type PublicationStatus } from '@manhwa/shared/constants/status';
import { scrim } from '@manhwa/ui/theme/tokens';

export type StatusInput = PublicationStatus | 'ongoing' | 'completed' | 'hiatus' | string | null;

interface StatusChipProps {
  status: StatusInput;
  /** `overlay` sits on cover art: dark scrim, coloured dot, white label. */
  variant?: 'soft' | 'overlay';
  className?: string;
}

const NORMALIZE: Record<string, PublicationStatus> = {
  'On Going': 'On Going',
  'ongoing': 'On Going',
  'Completed': 'Completed',
  'completed': 'Completed',
  'Hiatus': 'Hiatus',
  'hiatus': 'Hiatus',
};

const CHIP: Record<PublicationStatus, string> = {
  'On Going': 'bg-status-ongoing-bg',
  Completed: 'bg-status-completed-bg',
  Hiatus: 'bg-status-hiatus-bg',
};

const DOT: Record<PublicationStatus, string> = {
  'On Going': 'bg-status-ongoing-text',
  Completed: 'bg-status-completed-text',
  Hiatus: 'bg-status-hiatus-text',
};

const TEXT: Record<PublicationStatus, string> = {
  'On Going': 'text-status-ongoing-text',
  Completed: 'text-status-completed-text',
  Hiatus: 'text-status-hiatus-text',
};

export function StatusChip({ status, variant = 'soft', className }: StatusChipProps) {
  if (!status) return null;
  const canonical = NORMALIZE[status] ?? ('On Going' as PublicationStatus);

  if (variant === 'overlay') {
    return (
      <View
        className={cn('flex-row items-center gap-1.5 rounded-pill px-sm py-[3px]', className)}
        style={{ backgroundColor: scrim.strong }}
      >
        <View className={cn('h-1.5 w-1.5 rounded-full', DOT[canonical])} />
        <Text className="text-micro font-inter-semibold" style={{ color: scrim.text }}>
          {PUBLICATION_STATUS_LABEL[canonical]}
        </Text>
      </View>
    );
  }

  return (
    <View className={cn('self-start rounded-pill px-sm py-[3px]', CHIP[canonical], className)}>
      <Text className={cn('text-micro font-inter-semibold', TEXT[canonical])}>
        {PUBLICATION_STATUS_LABEL[canonical]}
      </Text>
    </View>
  );
}
