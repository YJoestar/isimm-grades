import 'server-only';
import { createServiceRoleClient } from '@/lib/supabase/admin';

export interface ArchiveSummary {
  status: 'ready' | 'unavailable';
  documents: number;
  numericMarks: number;
}

export async function getArchiveSummary(): Promise<ArchiveSummary> {
  const db = createServiceRoleClient();
  if (!db) return { status: 'unavailable', documents: 0, numericMarks: 0 };
  const [documents, marks] = await Promise.all([
    db.from('documents').select('id', { count: 'exact', head: true }).in('status', ['active', 'review_required']),
    db.from('grade_records').select('id', { count: 'exact', head: true }).eq('grade_value_kind', 'numeric').eq('review_status', 'approved'),
  ]);
  if (documents.error || marks.error) {
    console.error('Archive summary query failed', documents.error?.message ?? marks.error?.message);
    return { status: 'unavailable', documents: 0, numericMarks: 0 };
  }
  return { status: 'ready', documents: documents.count ?? 0, numericMarks: marks.count ?? 0 };
}
