import { connection } from 'next/server';
import { DocumentDetailClient } from './DocumentDetailClient';
import { getLiveArchiveDocument } from '@/lib/archive/live';
import { getDocumentAnalytics } from '@/lib/analytics/documents';

export default async function DocumentDetailPage({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  const { id } = await params;
  const [document, analysis] = await Promise.all([
    getLiveArchiveDocument(id),
    getDocumentAnalytics(id),
  ]);
  return <DocumentDetailClient doc={document} analysis={analysis} />;
}
