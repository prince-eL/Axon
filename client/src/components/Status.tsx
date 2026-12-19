import type { ReactNode } from 'react';
import { errorMessage } from '../api';

export function Loading({ label = 'Loading' }: { label?: string }) {
  return (
    <p className="status status--loading" role="status">
      <span className="status__dots" aria-hidden="true" />
      {label}…
    </p>
  );
}

export function ErrorNotice({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  return (
    <div className="notice notice--error" role="alert">
      <strong>Couldn’t load this.</strong> {errorMessage(error)}
      {onRetry && (
        <button type="button" className="button button--quiet" onClick={onRetry}>
          Try again
        </button>
      )}
    </div>
  );
}

export function EmptyState({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="empty">
      <p className="empty__title">{title}</p>
      {children && <p className="empty__body">{children}</p>}
    </div>
  );
}

export function FormError({ error }: { error: unknown }) {
  if (!error) return null;
  return (
    <p className="notice notice--error" role="alert">
      {errorMessage(error)}
    </p>
  );
}
