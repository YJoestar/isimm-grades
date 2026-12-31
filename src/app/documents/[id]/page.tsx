import { connection } from 'next/server';
import { DocumentDetailClient } from './DocumentDetailClient';
import { getLiveArchiveDocument } from '@/lib/archive/live';

export default async function DocumentDetailPage({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  const { id } = await params;
  const document = await getLiveArchiveDocument(id);
  return <DocumentDetailClient doc={document} />;
}
