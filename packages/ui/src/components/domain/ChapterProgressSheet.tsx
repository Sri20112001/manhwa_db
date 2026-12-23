import { useState } from 'react';
import { Text, View } from 'react-native';
import { Minus, Plus } from '@manhwa/ui/icons';

import { hapticSelection } from '@manhwa/shared/lib/haptics';
import { Button } from '@manhwa/ui/components/primitives/Button';
import { Chip } from '@manhwa/ui/components/primitives/Chip';
import { IconButton } from '@manhwa/ui/components/primitives/IconButton';
import { Input } from '@manhwa/ui/components/primitives/Input';
import { Sheet } from '@manhwa/ui/components/primitives/Sheet';

interface ChapterProgressSheetProps {
  visible: boolean;
  onClose: () => void;
  seriesTitle: string;
  currentChapter: number | null;
  totalChapters: number | null;
  /** Called with the chapter count the user chose. */
  onSave: (chapter: number) => void;
}

function parseChapter(text: string): number | null {
  const trimmed = text.trim();
  if (!/^\d+(\.\d+)?$/.test(trimmed)) return null;
  const value = Number(trimmed);
  return Number.isFinite(value) ? value : null;
}

function formatChapter(value: number): string {
  return String(Math.round(value * 10) / 10);
}

/**
 * Lets the user set how many chapters they have read to an exact number,
 * for catching up after reading elsewhere or fixing a wrong count.
 */
export function ChapterProgressSheet({
  visible,
  onClose,
  seriesTitle,
  currentChapter,
  totalChapters,
  onSave,
}: ChapterProgressSheetProps) {
  return (
    <Sheet visible={visible} onClose={onClose} accessibilityLabel="Update chapter progress">
      {visible ? (
        // Remounted on each open so the field starts from the saved progress.
        <ProgressForm
          key={`${seriesTitle}:${currentChapter ?? 0}`}
          seriesTitle={seriesTitle}
          currentChapter={currentChapter}
          totalChapters={totalChapters}
          onSave={onSave}
        />
      ) : null}
    </Sheet>
  );
}

function ProgressForm({
  seriesTitle,
  currentChapter,
  totalChapters,
  onSave,
}: Omit<ChapterProgressSheetProps, 'visible' | 'onClose'>) {
  const [text, setText] = useState(formatChapter(currentChapter ?? 0));

  const value = parseChapter(text);
  const base = value ?? currentChapter ?? 0;

  const step = (delta: number) => {
    hapticSelection();
    setText(formatChapter(Math.max(0, Math.floor(base) + delta)));
  };

  const changed = value != null && value !== (currentChapter ?? 0);

  return (
    <View className="gap-md p-lg">
      <View className="gap-xs">
        <Text className="font-inter-bold text-h3 text-foreground">Update progress</Text>
        <Text className="text-caption text-muted" numberOfLines={2}>
          How many chapters of {seriesTitle} have you read?
        </Text>
      </View>

      <View className="gap-sm flex-row items-center">
        <IconButton
          icon={Minus}
          accessibilityLabel="One chapter less"
          onPress={() => step(-1)}
          variant="surface"
        />
        <Input
          value={text}
          onChangeText={setText}
          keyboardType="decimal-pad"
          selectTextOnFocus
          accessibilityLabel="Chapters read"
          containerClassName="flex-1"
          style={{ textAlign: 'center', fontSize: 20, paddingVertical: 10 }}
        />
        <IconButton
          icon={Plus}
          accessibilityLabel="One chapter more"
          onPress={() => step(1)}
          variant="surface"
        />
      </View>

      <Text className="text-caption text-muted text-center">
        {totalChapters != null
          ? `of ${totalChapters} chapters · currently Ch. ${currentChapter ?? 0}`
          : `currently Ch. ${currentChapter ?? 0}`}
      </Text>

      <View className="gap-sm flex-row flex-wrap justify-center">
        <Chip label="+5" onPress={() => step(5)} />
        <Chip label="+10" onPress={() => step(10)} />
        {totalChapters != null && totalChapters > 0 ? (
          <Chip
            label={`Latest (${totalChapters})`}
            onPress={() => {
              hapticSelection();
              setText(String(totalChapters));
            }}
          />
        ) : null}
        <Chip
          label="Reset"
          onPress={() => {
            hapticSelection();
            setText('0');
          }}
        />
      </View>

      {value == null ? (
        <Text className="text-caption text-destructive text-center">
          Enter a chapter number, like 42 or 42.5.
        </Text>
      ) : null}

      <Button
        label={value != null ? `Save Ch. ${formatChapter(value)}` : 'Save'}
        disabled={!changed}
        onPress={() => {
          if (value == null) return;
          onSave(value);
        }}
        fullWidth
      />
    </View>
  );
}
