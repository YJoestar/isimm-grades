import { Suspense } from 'react';
import { connection } from 'next/server';
import { ArchiveClient } from './ArchiveClient';
import { getLiveArchiveDocuments } from '@/lib/archive/live';
import { syntheticDocuments } from '@/data/archive';
import { getFeatureFlags } from '@/lib/config/flags';

export default async function ArchivePage() {
  await connection();
  const flags = getFeatureFlags();
  const documents = flags.publicArchive
    ? await getLiveArchiveDocuments()
    : syntheticDocuments;

  return (
    <Suspense fallback={null}>
      <ArchiveClient documents={documents} syntheticNotice={!flags.publicArchive} />
    </Suspense>
  );
}
