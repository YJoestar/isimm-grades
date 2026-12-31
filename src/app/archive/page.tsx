import { Suspense } from 'react';
import { connection } from 'next/server';
import { ArchiveClient } from './ArchiveClient';
import { getLiveArchiveDocuments } from '@/lib/archive/live';

export default async function ArchivePage() {
  await connection();
  const documents = await getLiveArchiveDocuments();
  return (
    <Suspense fallback={null}>
      <ArchiveClient documents={documents} />
    </Suspense>
  );
}
