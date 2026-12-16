import { Pressable, ScrollView, Text, View } from 'react-native';
import { router, type ErrorBoundaryProps } from 'expo-router';

import { darkColors } from '@manhwa/ui/theme/tokens';

/**
 * Shown by expo-router when a screen throws while rendering, instead of a
 * blank screen. Export it as `ErrorBoundary` from a route or layout file.
 *
 * It may render outside the theme provider (when the root layout itself
 * fails), so it uses fixed colours that match the app's dark default.
 */
export function RouteErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  const goHome = () => {
    try {
      router.replace('/(tabs)');
    } catch {
      void retry();
    }
  };

  return (
    <View
      accessibilityRole="alert"
      style={{
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        padding: 24,
        backgroundColor: darkColors.background,
      }}
    >
      <View style={{ width: '100%', maxWidth: 420, gap: 12 }}>
        <Text
          style={{ color: darkColors.foreground, fontSize: 22, fontWeight: '700', textAlign: 'center' }}
        >
          Something went wrong
        </Text>
        <Text
          style={{ color: darkColors.muted, fontSize: 15, lineHeight: 21, textAlign: 'center' }}
        >
          This screen hit an unexpected error. Your library and bookmarks are safe. Try again, or
          go back to the home screen.
        </Text>

        {__DEV__ ? (
          <ScrollView
            style={{
              maxHeight: 160,
              borderRadius: 10,
              borderWidth: 1,
              borderColor: darkColors.border,
              backgroundColor: darkColors.surface,
            }}
            contentContainerStyle={{ padding: 12 }}
          >
            <Text
              selectable
              style={{ color: darkColors.destructive, fontFamily: 'monospace', fontSize: 12 }}
            >
              {error.name}: {error.message}
            </Text>
          </ScrollView>
        ) : null}

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Try again"
          onPress={() => void retry()}
          style={({ pressed }) => ({
            marginTop: 8,
            alignItems: 'center',
            borderRadius: 999,
            paddingVertical: 14,
            backgroundColor: darkColors.primary,
            opacity: pressed ? 0.8 : 1,
          })}
        >
          <Text style={{ color: darkColors.onPrimary, fontSize: 16, fontWeight: '600' }}>
            Try again
          </Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Go to home screen"
          onPress={goHome}
          style={({ pressed }) => ({
            alignItems: 'center',
            borderRadius: 999,
            paddingVertical: 14,
            borderWidth: 1,
            borderColor: darkColors.border,
            opacity: pressed ? 0.7 : 1,
          })}
        >
          <Text style={{ color: darkColors.foreground, fontSize: 16, fontWeight: '600' }}>
            Go home
          </Text>
        </Pressable>
      </View>
    </View>
  );
}
