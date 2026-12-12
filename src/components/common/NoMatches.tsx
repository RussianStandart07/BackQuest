import { EmptyState } from './EmptyState';

/** Shown when search and filters leave nothing of a list that has content. */
export function NoMatches({ onClear }: { onClear: () => void }) {
  return (
    <EmptyState
      icon="magnify"
      title="No matches"
      message="Try a different search or filter."
      action={{ label: 'Clear search and filters', onPress: onClear }}
    />
  );
}
