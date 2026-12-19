import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { api, errorMessage } from '../api';
import { useResource } from '../useResource';
import { BoardView } from '../components/BoardView';
import { Postmark } from '../components/Postmark';
import { EmptyState } from '../components/Status';

export function CommonsPage() {
  return (
    <BoardView
      summaryPath="/boards/global"
      eyebrow="Every school"
      intro="The shared board for every school on Axon. Say hello, share news, find pen pals."
      emptyHint="Be the first to write something for every school to read."
    />
  );
}

export function SchoolBoardPage() {
  return (
    <BoardView
      summaryPath="/boards/school"
      eyebrow="Your school only"
      intro="Private to your school. Only members of your school can read this board."
      emptyHint="Post an update for your school."
    />
  );
}

export function MyBoardPage() {
  return (
    <BoardView
      summaryPath="/boards/personal/me"
      eyebrow="Your personal board"
      intro="Only people you approve can read this. Your school administrator can also see it."
      emptyHint="Write your first update. Only followers you approve will see it."
      aside={<FollowRequests />}
    />
  );
}

export function PersonBoardPage() {
  const { username = '' } = useParams();
  const encoded = encodeURIComponent(username);
  return (
    <BoardView
      summaryPath={`/boards/personal/${encoded}`}
      accessRequestPath={`/boards/personal/${encoded}/access-request`}
      eyebrow={`@${username}`}
      intro="A personal board."
      emptyHint="Nothing has been posted here yet."
    />
  );
}

interface FollowRequest {
  userId: string;
  username: string;
  displayName: string;
  schoolName: string;
  status: 'PENDING' | 'APPROVED';
}

function FollowRequests() {
  const requests = useResource(
    () => api<FollowRequest[]>('/boards/personal/me/access-requests'),
    'follow-requests',
  );
  const [error, setError] = useState<string | null>(null);

  async function decide(userId: string, decision: 'approve' | 'remove') {
    try {
      await api(`/boards/personal/me/access-requests/${userId}`, { body: { decision } });
      requests.reload();
    } catch (caught) {
      setError(errorMessage(caught));
    }
  }

  if (!requests.data) return null;
  return (
    <details className="panel" open={requests.data.some((request) => request.status === 'PENDING')}>
      <summary className="panel__title">Followers ({requests.data.length})</summary>
      {requests.data.length === 0 && (
        <EmptyState title="No followers yet">
          Share your username so friends can ask to follow you.
        </EmptyState>
      )}
      {error && (
        <p className="notice notice--error" role="alert">
          {error}
        </p>
      )}
      <ul className="list">
        {requests.data.map((request) => (
          <li key={request.userId} className="list__row">
            <span>
              <strong>{request.displayName}</strong>{' '}
              <span className="mono muted">@{request.username}</span>{' '}
              <Postmark school={request.schoolName} />
            </span>
            <span className="row">
              {request.status === 'PENDING' && (
                <button
                  type="button"
                  className="button button--primary"
                  onClick={() => void decide(request.userId, 'approve')}
                >
                  Approve
                </button>
              )}
              <button
                type="button"
                className="button button--quiet"
                onClick={() => void decide(request.userId, 'remove')}
              >
                {request.status === 'PENDING' ? 'Decline' : 'Remove'}
              </button>
            </span>
          </li>
        ))}
      </ul>
    </details>
  );
}
