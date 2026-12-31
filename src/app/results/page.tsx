import { connection } from 'next/server';
import { ClassAnalyticsClient } from './ClassAnalyticsClient';
import { getClassAnalytics } from '@/lib/analytics/classes';

export const metadata = {
  title: 'Class performance - M-ARK',
  description: 'Live class-level analysis of published numeric mark entries from indexed ISIMM grade sheets.',
};

export default async function ResultsPage() {
  await connection();
  const data = await getClassAnalytics();
  return <ClassAnalyticsClient data={data} />;
}
