import { useLocalSearchParams } from 'expo-router';
import { ReviewEditorScreen } from '@manhwa/ui/screens/review/ReviewEditorScreen';

export default function ReviewEditorRoute() {
  const { identifier } = useLocalSearchParams<{ identifier: string }>();
  return <ReviewEditorScreen identifier={identifier ?? ''} />;
}
