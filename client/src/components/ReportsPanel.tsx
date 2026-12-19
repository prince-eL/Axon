import { useState } from 'react';
import { api, errorMessage } from '../api';
import { useResource } from '../useResource';
import { formatDate } from '../format';
import type { Report } from '../types';
import { Postmark } from './Postmark';
import { EmptyState, ErrorNotice, Loading } from './Status';

export function ReportsPanel() {
  const reports = useResource(
    () => api<{ reports: Report[] }>('/moderation/reports?status=OPEN'),
    'open-reports',
  );
  const [error, setError] = useState<string | null>(null);

  async function resolve(reportId: string, action: 'hide' | 'dismiss') {
    try {
      await api(`/moderation/reports/${reportId}/resolve`, { body: { action } });
      reports.reload();
    } catch (caught) {
      setError(errorMessage(caught));
    }
  }

  return (
    <section className="panel" aria-labelledby="reports-title">
      <h2 id="reports-title" className="panel__title">
        Open reports
      </h2>
      {reports.isLoading && !reports.data && <Loading label="Loading reports" />}
      {reports.error != null && <ErrorNotice error={reports.error} onRetry={reports.reload} />}
      {error && (
        <p className="notice notice--error" role="alert">
          {error}
        </p>
      )}
      {reports.data?.reports.length === 0 && (
        <EmptyState title="No open reports">Reported posts and messages appear here.</EmptyState>
      )}
      <ul className="list">
        {reports.data?.reports.map((report) => (
          <li key={report.id} className="report-card">
            <p className="mono muted">
              {report.targetType} reported by @{report.reportedBy} · {formatDate(report.createdAt)}
            </p>
            <p>
              <strong>Reason:</strong> {report.reason}
            </p>
            {report.author && (
              <p>
                <strong>Author:</strong> {report.author.displayName}{' '}
                <span className="mono muted">@{report.author.username}</span>{' '}
                <Postmark school={report.author.schoolName} />
              </p>
            )}
            <blockquote className="report-card__quote">
              {report.isHidden ? 'Already hidden.' : report.content}
            </blockquote>
            <div className="row">
              <button
                type="button"
                className="button button--primary"
                onClick={() => void resolve(report.id, 'hide')}
              >
                Hide content
              </button>
              <button
                type="button"
                className="button button--quiet"
                onClick={() => void resolve(report.id, 'dismiss')}
              >
                Dismiss
              </button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
