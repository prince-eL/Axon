import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api, errorMessage } from '../api';
import { formatDate } from '../format';
import type { Post } from '../types';
import { Postmark } from './Postmark';
import { ReportForm } from './ReportForm';

export function PostItem({ post, onHidden }: { post: Post; onHidden: (postId: string) => void }) {
  const [isReporting, setIsReporting] = useState(false);
  const [hideError, setHideError] = useState<string | null>(null);
  const canReport = !post.isMine && !post.isHidden;
  const canHide = post.canModerate && !post.isHidden;

  async function hide() {
    if (!window.confirm('Hide this post for everyone? This is recorded in the audit log.')) return;
    try {
      await api(`/moderation/posts/${post.id}/hide`, { method: 'POST' });
      onHidden(post.id);
    } catch (caught) {
      setHideError(errorMessage(caught));
    }
  }

  return (
    <article className="letter">
      <header className="letter__head">
        <Link to={`/people/${post.author.username}`} className="letter__author">
          {post.author.displayName}
        </Link>
        <span className="mono muted">@{post.author.username}</span>
        <Postmark school={post.author.schoolName} />
        <time className="mono muted letter__time" dateTime={post.createdAt}>
          {formatDate(post.createdAt)}
        </time>
      </header>
      {post.isHidden ? (
        <p className="letter__removed">Removed by a moderator.</p>
      ) : (
        <p className="letter__body">{post.body}</p>
      )}
      {(canReport || canHide) && (
        <footer className="letter__actions">
          {canReport && (
            <button
              type="button"
              className="button button--quiet"
              onClick={() => setIsReporting(true)}
              aria-expanded={isReporting}
            >
              Report
            </button>
          )}
          {canHide && (
            <button
              type="button"
              className="button button--quiet button--danger"
              onClick={() => void hide()}
            >
              Hide post
            </button>
          )}
        </footer>
      )}
      {hideError && (
        <p className="notice notice--error" role="alert">
          {hideError}
        </p>
      )}
      {isReporting && (
        <ReportForm targetType="post" targetId={post.id} onClose={() => setIsReporting(false)} />
      )}
    </article>
  );
}
