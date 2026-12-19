import { useState, type ReactNode } from 'react';
import { api, errorMessage } from '../api';
import { useResource } from '../useResource';
import type { BoardSummary } from '../types';
import { PostFeed } from './PostFeed';
import { ErrorNotice, Loading } from './Status';

interface BoardViewProps {
  /** API path that describes the board, e.g. /boards/global */
  summaryPath: string;
  eyebrow: string;
  intro: string;
  emptyHint: string;
  /** API path to request access when the board is private and locked. */
  accessRequestPath?: string;
  aside?: ReactNode;
}

export function BoardView({
  summaryPath,
  eyebrow,
  intro,
  emptyHint,
  accessRequestPath,
  aside,
}: BoardViewProps) {
  const summary = useResource(() => api<BoardSummary>(summaryPath), summaryPath);

  if (summary.isLoading && !summary.data) return <Loading label="Opening board" />;
  if (summary.error != null || !summary.data)
    return <ErrorNotice error={summary.error} onRetry={summary.reload} />;

  const board = summary.data;
  return (
    <>
      <header className="page__head">
        <p className="eyebrow">{eyebrow}</p>
        <h1 className="display">{board.title}</h1>
        <p className="lede">{intro}</p>
      </header>
      {aside}
      {board.canRead ? (
        <PostFeed board={board} emptyHint={emptyHint} />
      ) : (
        <LockedBoard
          board={board}
          accessRequestPath={accessRequestPath}
          onRequested={summary.reload}
        />
      )}
    </>
  );
}

function LockedBoard({
  board,
  accessRequestPath,
  onRequested,
}: {
  board: BoardSummary;
  accessRequestPath?: string;
  onRequested: () => void;
}) {
  const [error, setError] = useState<string | null>(null);

  async function requestAccess() {
    if (!accessRequestPath) return;
    try {
      await api(accessRequestPath, { method: 'POST' });
      onRequested();
    } catch (caught) {
      setError(errorMessage(caught));
    }
  }

  const isPending = board.accessStatus === 'PENDING';
  return (
    <div className="locked">
      <p className="locked__title">This board is private.</p>
      <p>
        {isPending
          ? 'You have asked to follow it. The owner has not answered yet.'
          : 'Ask the owner to let you read it.'}
      </p>
      {!isPending && accessRequestPath && (
        <button
          type="button"
          className="button button--primary"
          onClick={() => void requestAccess()}
        >
          Ask to follow
        </button>
      )}
      {error && (
        <p className="notice notice--error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
