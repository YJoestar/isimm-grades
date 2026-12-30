'use client';

import Link from 'next/link';
import { useSettings } from '@/components/SettingsProvider';

export default function NotFound() {
  const { dictionary: d } = useSettings();

  return (
    <div className="mark-container" style={{ paddingBlock: 'var(--space-16)' }}>
      <h1 style={{ marginBottom: 'var(--space-4)' }}>{d.notFound.title}</h1>
      <p className="mark-muted" style={{ marginBottom: 'var(--space-6)' }}>
        {d.notFound.body}
      </p>
      <Link href="/" className="mark-button mark-button--primary">
        {d.notFound.homeAction}
      </Link>
    </div>
  );
}
