import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../api';
import { useResource } from '../useResource';
import { formatDate } from '../format';
import type { ConversationDetail, ConversationSummary, Message, Person } from '../types';
import { Composer } from '../components/Composer';
import { Postmark } from '../components/Postmark';
import { ReportForm } from '../components/ReportForm';
import { EmptyState, ErrorNotice, FormError, Loading } from '../components/Status';
import { useProfile } from '../AuthContext';

const MAX_MESSAGE_LENGTH = 5000;
const MAX_RECIPIENTS = 10;

export function MailboxPage() {
  const inbox = useResource(
    () => api<{ conversations: ConversationSummary[] }>('/conversations'),
    'inbox',
  );

  return (
    <>
      <header className="page__head page__head--with-action">
        <div>
          <p className="eyebrow">Private</p>
          <h1 className="display">Mail</h1>
        </div>
        <Link to="/mail/new" className="button button--primary">
          Write a letter
        </Link>
      </header>
      {inbox.isLoading && !inbox.data && <Loading label="Opening your mail" />}
      {inbox.error != null && <ErrorNotice error={inbox.error} onRetry={inbox.reload} />}
      {inbox.data?.conversations.length === 0 && (
        <EmptyState title="Your mailbox is empty">
          Write to a student at any school on Axon using their username.
        </EmptyState>
      )}
      <ol className="mailbox">
        {inbox.data?.conversations.map((conversation) => (
          <li key={conversation.id}>
            <ConversationRow conversation={conversation} />
          </li>
        ))}
      </ol>
    </>
  );
}

function ConversationRow({ conversation }: { conversation: ConversationSummary }) {
  const { username } = useProfile();
  const others = conversation.participants.filter((person) => person.username !== username);
  return (
    <Link
      to={`/mail/${conversation.id}`}
      className={`envelope ${conversation.isUnread ? 'envelope--unread' : ''}`}
    >
      <span className="envelope__who">
        {conversation.isUnread && <span className="envelope__flag">New</span>}
        {others.map((person) => person.displayName).join(', ')}
      </span>
      <span className="envelope__subject">{conversation.subject}</span>
      <span className="envelope__preview muted">
        {conversation.preview ?? 'Message removed by a moderator.'}
      </span>
      <time className="mono muted envelope__time" dateTime={conversation.lastMessageAt}>
        {formatDate(conversation.lastMessageAt)}
      </time>
    </Link>
  );
}

export function ComposePage() {
  const navigate = useNavigate();
  const [recipients, setRecipients] = useState<Person[]>([]);
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [error, setError] = useState<unknown>(null);
  const [isSending, setIsSending] = useState(false);

  async function send(event: FormEvent) {
    event.preventDefault();
    setIsSending(true);
    setError(null);
    try {
      const recipientUsernames = recipients.map((person) => person.username);
      const created = await api<{ id: string }>('/conversations', {
        body: { subject, recipientUsernames, body },
      });
      navigate(`/mail/${created.id}`);
    } catch (caught) {
      setError(caught);
    } finally {
      setIsSending(false);
    }
  }

  return (
    <>
      <header className="page__head">
        <p className="eyebrow">Mail</p>
        <h1 className="display">Write a letter</h1>
      </header>
      <form className="stack sheet" onSubmit={send}>
        <RecipientPicker recipients={recipients} onChange={setRecipients} />
        <label className="field">
          <span className="field__label">Subject</span>
          <input
            required
            maxLength={120}
            value={subject}
            onChange={(event) => setSubject(event.target.value)}
          />
        </label>
        <label className="field">
          <span className="field__label">Your letter</span>
          <textarea
            required
            rows={8}
            maxLength={MAX_MESSAGE_LENGTH}
            value={body}
            onChange={(event) => setBody(event.target.value)}
          />
        </label>
        <FormError error={error} />
        <button
          type="submit"
          className="button button--primary"
          disabled={isSending || recipients.length === 0}
        >
          {isSending ? 'Sending…' : 'Send letter'}
        </button>
      </form>
    </>
  );
}

/** Recipients are added by exact username, like an email address, and checked before sending. */
function RecipientPicker({
  recipients,
  onChange,
}: {
  recipients: Person[];
  onChange: (people: Person[]) => void;
}) {
  const [username, setUsername] = useState('');
  const [error, setError] = useState<unknown>(null);
  const [isChecking, setIsChecking] = useState(false);
  const isFull = recipients.length >= MAX_RECIPIENTS;

  async function addRecipient() {
    const wanted = username.trim().replace(/^@/, '').toLowerCase();
    if (!wanted || recipients.some((person) => person.username === wanted)) return;
    setIsChecking(true);
    setError(null);
    try {
      const person = await api<Person>(`/users/${encodeURIComponent(wanted)}`);
      onChange([...recipients, person]);
      setUsername('');
    } catch (caught) {
      setError(caught);
    } finally {
      setIsChecking(false);
    }
  }

  return (
    <fieldset className="field">
      <legend className="field__label">To</legend>
      {recipients.length > 0 && (
        <ul className="chips">
          {recipients.map((person) => (
            <li key={person.username} className="chip">
              {person.displayName} <Postmark school={person.schoolName} />
              <button
                type="button"
                className="chip__remove"
                aria-label={`Remove ${person.displayName}`}
                onClick={() => onChange(recipients.filter((other) => other !== person))}
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="row">
        <input
          aria-label="Recipient username"
          placeholder="username"
          value={username}
          disabled={isFull}
          onChange={(event) => setUsername(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.preventDefault();
              void addRecipient();
            }
          }}
        />
        <button
          type="button"
          className="button button--outline"
          onClick={() => void addRecipient()}
          disabled={isChecking || isFull}
        >
          {isChecking ? 'Checking…' : 'Add'}
        </button>
      </div>
      <span className="field__hint">
        Type their exact Axon username. Up to {MAX_RECIPIENTS} people.
      </span>
      <FormError error={error} />
    </fieldset>
  );
}

export function ConversationPage() {
  const { conversationId = '' } = useParams();
  const thread = useResource(
    () => api<ConversationDetail>(`/conversations/${conversationId}`),
    conversationId,
  );

  async function reply(body: string) {
    await api(`/conversations/${conversationId}/messages`, { body: { body } });
    thread.reload();
  }

  if (thread.isLoading && !thread.data) return <Loading label="Opening letter" />;
  if (thread.error != null || !thread.data)
    return <ErrorNotice error={thread.error} onRetry={thread.reload} />;

  // The API returns newest first for paging; a conversation reads oldest to newest.
  const messages = [...thread.data.messages].reverse();
  return (
    <>
      <header className="page__head">
        <p className="eyebrow">
          <Link to="/mail">← Mail</Link>
        </p>
        <h1 className="display">{thread.data.subject}</h1>
        <p className="lede">
          Between{' '}
          {thread.data.participants
            .map((person) => `${person.displayName} (${person.schoolName})`)
            .join(', ')}
        </p>
      </header>
      <ol className="thread">
        {messages.map((message) => (
          <li key={message.id}>
            <MessageItem message={message} />
          </li>
        ))}
      </ol>
      <Composer
        label="Reply"
        placeholder="Write your reply…"
        maxLength={MAX_MESSAGE_LENGTH}
        onSubmit={reply}
      />
    </>
  );
}

function MessageItem({ message }: { message: Message }) {
  const [isReporting, setIsReporting] = useState(false);
  return (
    <article className={`letter ${message.isMine ? 'letter--mine' : ''}`}>
      <header className="letter__head">
        <span className="letter__author">
          {message.isMine ? 'You' : message.sender.displayName}
        </span>
        <Postmark school={message.sender.schoolName} />
        <time className="mono muted letter__time" dateTime={message.createdAt}>
          {formatDate(message.createdAt)}
        </time>
      </header>
      {message.isHidden ? (
        <p className="letter__removed">Removed by a moderator.</p>
      ) : (
        <p className="letter__body">{message.body}</p>
      )}
      {!message.isMine && !message.isHidden && !isReporting && (
        <footer className="letter__actions">
          <button
            type="button"
            className="button button--quiet"
            onClick={() => setIsReporting(true)}
          >
            Report
          </button>
        </footer>
      )}
      {isReporting && (
        <ReportForm
          targetType="message"
          targetId={message.id}
          onClose={() => setIsReporting(false)}
        />
      )}
    </article>
  );
}
