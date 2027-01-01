import { connection } from 'next/server';
import { DocumentDetailClient } from './DocumentDetailClient';
import { getLiveArchiveDocument } from '@/lib/archive/live';
import { getDocumentById } from '@/data/archive';
import { getFeatureFlags } from '@/lib/config/flags';

export default async function DocumentDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await connection();
  const { id } = await params;
  const flags = getFeatureFlags();
  const document = flags.publicArchive
    ? await getLiveArchiveDocument(id)
    : (getDocumentById(id) ?? null);

  return <DocumentDetailClient doc={document} />;
}
