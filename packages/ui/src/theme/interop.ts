import { cssInterop } from 'nativewind';
import Animated from 'react-native-reanimated';

// NativeWind only maps `className` on components it knows about. Without this, classes on
// animated views and text are dropped without a warning.
cssInterop(Animated.View, { className: 'style' });
cssInterop(Animated.Text, { className: 'style' });
