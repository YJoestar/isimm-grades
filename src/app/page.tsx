import { connection } from 'next/server';
import HomeClient from './HomeClient';
import { getArchiveSummary } from '@/lib/analytics/summary';

export default async function HomePage() {
  await connection();
  const summary = await getArchiveSummary();
  return <HomeClient summary={summary} />;
}
