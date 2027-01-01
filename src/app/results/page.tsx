import { Suspense } from 'react';
import { syntheticResults } from '@/data/archive';
import { ResultsClient } from './ResultsClient';

export const metadata = {
  title: 'Results - M-ARK',
  description:
    'Synthetic sample result records preserving original source notation (ABS, blank, dash and numeric values unchanged).',
};

export default function ResultsPage() {
  return (
    <Suspense fallback={null}>
      <ResultsClient records={syntheticResults} />
    </Suspense>
  );
}
