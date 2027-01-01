import { connection } from 'next/server';
import HomeClient from './HomeClient';
import { getArchiveSummary } from '@/lib/analytics/summary';
import { getFeatureFlags } from '@/lib/config/flags';

export default async function HomePage() {
  await connection();
  const flags = getFeatureFlags();
  const summary = flags.publicArchive
    ? await getArchiveSummary()
    : { status: 'unavailable' as const, documents: 0, numericMarks: 0 };
  return <HomeClient summary={summary} />;
}
