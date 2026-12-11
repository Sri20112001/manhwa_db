import { SkeletonSeriesRow } from '@/ui/components/feedback/Skeleton';
import { Button } from '@/ui/components/primitives/Button';

/** Two placeholder rows while a profile tab loads. */
export function TabSkeleton() {
  return (
    <>
      <SkeletonSeriesRow />
      <SkeletonSeriesRow />
    </>
  );
}

export function LoadMoreButton({
  hasNextPage,
  fetchNextPage,
}: {
  hasNextPage: boolean;
  fetchNextPage: () => void;
}) {
  if (!hasNextPage) return null;
  return (
    <Button
      label="Load more"
      variant="outline"
      size="sm"
      onPress={fetchNextPage}
      fullWidth
      className="mt-sm"
    />
  );
}
