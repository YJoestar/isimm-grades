'use client';

import { useSettings } from '@/components/SettingsProvider';
import styles from './results.module.css';
import skeleton from './results-skeleton.module.css';

export function ResultsSkeleton() {
  const { dictionary: d } = useSettings();

  return (
    <div className={`mark-container ${styles.page}`} aria-busy="true">
      <span className="visually-hidden">{d.results.loading}</span>

      <div className={styles.pageHead} aria-hidden="true">
        <div className={skeleton.title} />
        <div className={skeleton.subtitle} />
        <div className={skeleton.context} />
      </div>

      <div className={styles.ledger} aria-hidden="true">
        <div className={skeleton.toolbar}>
          <div className={skeleton.search} />
          <div className={skeleton.select} />
          <div className={skeleton.select} />
          <div className={skeleton.button} />
        </div>

        <div className={skeleton.metaBar}>
          <div className={skeleton.metaTitle} />
          <div className={skeleton.toggle} />
        </div>

        {Array.from({ length: 8 }, (_, index) => (
          <div className={skeleton.row} key={index}>
            <span className={skeleton.cellSubject} />
            <span className={skeleton.cellText} />
            <span className={skeleton.cellText} />
            <span className={skeleton.cellScore} />
            <span className={skeleton.cellSource} />
          </div>
        ))}
      </div>
    </div>
  );
}
