'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { ArrowRight, ArrowUpRight, UserCircle2 } from 'lucide-react';
import { useSettings } from '@/components/SettingsProvider';
import { ArchitecturalRule } from '@/components/ArchitecturalRule';
import { programmeFamilies, programmeLabel } from '@/data/archive';
import type { ArchiveSummary } from '@/lib/analytics/summary';
import styles from './page.module.css';

export default function HomeClient({ summary }: { summary: ArchiveSummary }) {
  const { dictionary: d } = useSettings();
  const router = useRouter();
  const [query, setQuery] = useState('');

  function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = query.trim();
    router.push(trimmed ? `/archive?q=${encodeURIComponent(trimmed)}` : '/archive');
  }

  return (
    <div className={`mark-container ${styles.home}`}>
      <section className={styles.hero} aria-labelledby="home-headline">
        <div className={styles.heroContent}>
          <h1 id="home-headline" className={styles.headline}>
            {d.home.headline}
          </h1>
          <p className={styles.intro}>{d.home.intro}</p>

          <form className={styles.searchForm} onSubmit={onSubmit} role="search">
            <div>
              <label htmlFor="home-search" className="mark-label">
                {d.home.searchLabel}
              </label>
              <input
                id="home-search"
                type="search"
                className={`mark-input ${styles.searchInput}`}
                placeholder={d.home.searchPlaceholder}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                autoComplete="off"
              />
            </div>
            <button type="submit" className={`mark-button mark-button--primary ${styles.searchButton}`}>
              {d.home.searchAction}
              <ArrowRight size={16} aria-hidden="true" />
            </button>
          </form>

          <div className={styles.heroActions}>
            <Link href="/sign-in" className={`mark-button mark-button--primary ${styles.heroAction}`}>
              <UserCircle2 size={16} aria-hidden="true" />
              {d.home.nameSignInAction}
            </Link>
            <Link href="/account" className={`mark-button ${styles.heroAction}`}>
              {d.home.accountAction}
              <ArrowRight size={16} aria-hidden="true" />
            </Link>
          </div>
        </div>

        <ArchitecturalRule className={styles.motif} />
      </section>

      {summary.status === 'ready' && (
        <section className={styles.liveSummary} aria-label={d.home.liveSummaryLabel}>
          <div>
            <strong>{summary.documents.toLocaleString()}</strong>
            <span>{d.home.liveDocuments}</span>
          </div>
          <div>
            <strong>{summary.numericMarks.toLocaleString()}</strong>
            <span>{d.home.liveMarks}</span>
          </div>
          <Link href="/results" className={styles.analysisLink}>
            {d.home.exploreAnalysis} <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </section>
      )}

      <section className={styles.browse} aria-labelledby="browse-heading">
        <div className={styles.browseIntro}>
          <h2 id="browse-heading" className={styles.sectionTitle}>
            {d.home.browseHeading}
          </h2>
          <p className={`mark-muted ${styles.sectionBody}`}>{d.home.browseIntro}</p>
        </div>
        <div>
          <div className={styles.programmeList}>
            {programmeFamilies.map((family) => (
              <Link
                key={family}
                href={`/archive?programme=${family}`}
                className={styles.programmeLink}
              >
                <span>{programmeLabel(family, d)}</span>
                <ArrowRight size={18} className={styles.programmeArrow} aria-hidden="true" />
              </Link>
            ))}
          </div>
        </div>
      </section>

      <div className={styles.notes}>
        <section className={styles.note} aria-labelledby="source-heading">
          <span className={styles.noteMark} aria-hidden="true">
            <ArrowUpRight size={16} />
          </span>
          <div>
            <h2 id="source-heading" className={styles.sectionTitle}>
              {d.home.sourceHeading}
            </h2>
            <p className={styles.sectionBody}>{d.home.sourceBody}</p>
          </div>
        </section>

        <section className={styles.note} aria-labelledby="limits-heading">
          <span className={styles.noteMark} aria-hidden="true">
            <ArrowUpRight size={16} />
          </span>
          <div>
            <h2 id="limits-heading" className={styles.sectionTitle}>
              {d.home.limitsHeading}
            </h2>
            <p className={styles.sectionBody}>{d.home.limitsBody}</p>
          </div>
        </section>
      </div>

      <p className={`mark-hint ${styles.searchHint}`}>{d.brand.independenceShort}</p>
    </div>
  );
}
