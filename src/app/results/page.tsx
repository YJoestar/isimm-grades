import { Suspense } from 'react';
import { syntheticResults } from '@/data/archive';
import { ResultsClient } from './ResultsClient';
import { ResultsSkeleton } from './ResultsSkeleton';

export const metadata = {
  title: 'My Results — M-ARK',
  description:
    'Source-linked ISIMM grade records with original notation, provenance and document references.',
};

export default function ResultsPage() {
  return (
    <Suspense fallback={<ResultsSkeleton />}>
      <ResultsClient records={syntheticResults} />
    </Suspense>
  );
}