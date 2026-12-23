import { useEffect, useState } from 'react';
import { Modal, Pressable, Text, View } from 'react-native';

import { registerConfirmHandler, type ConfirmRequest } from '@manhwa/shared/lib/confirm';
import { Button } from '@manhwa/ui/components/primitives/Button';
import { TriangleAlert } from '@manhwa/ui/icons';
import { useThemeColors } from '@manhwa/ui/theme/ThemeProvider';

export function ConfirmDialogHost() {
  const colors = useThemeColors();
  const [request, setRequest] = useState<ConfirmRequest | null>(null);

  useEffect(() => {
    return registerConfirmHandler((next) => {
      setRequest(next);
    });
  }, []);

  if (!request) return null;

  const close = () => setRequest(null);

  const handleConfirm = () => {
    const fn = request.onConfirm;
    setRequest(null);
    fn();
  };

  return (
    <Modal visible transparent animationType="fade" onRequestClose={close}>
      <Pressable
        onPress={close}
        className="flex-1 items-center justify-center bg-black/70 px-lg"
      >
        <Pressable
          onPress={(e) => e.stopPropagation()}
          className="w-full max-w-sm gap-md rounded-lg border border-border bg-elevated p-lg shadow-xl"
        >
          <View className="flex-row items-center gap-sm">
            {request.destructive ? (
              <View className="h-9 w-9 items-center justify-center rounded-full bg-destructive/15">
                <TriangleAlert size={18} color={colors.destructive} />
              </View>
            ) : null}
            <Text className="flex-1 font-inter-bold text-h3 text-foreground">
              {request.title}
            </Text>
          </View>

          <Text className="font-inter text-body text-muted">{request.message}</Text>

          <View className="flex-row justify-end gap-sm pt-xs">
            <Button
              label={request.cancelLabel ?? 'Cancel'}
              size="sm"
              variant="outline"
              onPress={close}
            />
            <Button
              label={request.confirmLabel}
              size="sm"
              variant={request.destructive ? 'destructive' : 'primary'}
              onPress={handleConfirm}
            />
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}
