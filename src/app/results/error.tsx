'use client';

import { useEffect } from 'react';
import { AlertCircle } from 'lucide-react';
import { useSettings } from '@/components/SettingsProvider';
import styles from './results-error.module.css';

export default function ResultsError({
  error,
  reset,
}: {
  error: Error;
  reset: () => void;
}) {
  const { dictionary: d } = useSettings();

  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className={`mark-container ${styles.error}`}>
      <AlertCircle size={24} className={styles.icon} aria-hidden="true" />
      <h1 className={styles.title}>{d.results.errorTitle}</h1>
      <p className={styles.body}>{d.results.errorBody}</p>
      <button type="button" className="mark-button mark-button--primary" onClick={reset}>
        {d.results.retry}
      </button>
    </div>
  );
}
