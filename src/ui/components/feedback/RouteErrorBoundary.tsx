import { Pressable, ScrollView, Text, View } from 'react-native';
import { router, type ErrorBoundaryProps } from 'expo-router';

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
        backgroundColor: '#000000',
      }}
    >
      <View style={{ width: '100%', maxWidth: 420, gap: 12 }}>
        <Text style={{ color: '#FAFAFA', fontSize: 22, fontWeight: '700', textAlign: 'center' }}>
          Something went wrong
        </Text>
        <Text style={{ color: '#A1A1AA', fontSize: 15, lineHeight: 21, textAlign: 'center' }}>
          This screen hit an unexpected error. Your library and bookmarks are safe. Try again, or
          go back to the home screen.
        </Text>

        {__DEV__ ? (
          <ScrollView
            style={{
              maxHeight: 160,
              borderRadius: 10,
              borderWidth: 1,
              borderColor: '#27272A',
              backgroundColor: '#0B0B0B',
            }}
            contentContainerStyle={{ padding: 12 }}
          >
            <Text selectable style={{ color: '#F87171', fontFamily: 'monospace', fontSize: 12 }}>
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
            backgroundColor: '#9B3E64',
            opacity: pressed ? 0.8 : 1,
          })}
        >
          <Text style={{ color: '#FFFFFF', fontSize: 16, fontWeight: '600' }}>Try again</Text>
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
            borderColor: '#27272A',
            opacity: pressed ? 0.7 : 1,
          })}
        >
          <Text style={{ color: '#FFFFFF', fontSize: 16, fontWeight: '600' }}>Go home</Text>
        </Pressable>
      </View>
    </View>
  );
}
