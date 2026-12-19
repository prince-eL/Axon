import { useState, type FormEvent } from 'react';
import { api, errorMessage } from '../api';
import { useResource } from '../useResource';
import { formatDate } from '../format';
import { useProfile } from '../AuthContext';
import type { AccountStatus, Student } from '../types';
import { AccountActions, type AccountAction } from '../components/AccountActions';
import { ReportsPanel } from '../components/ReportsPanel';
import { EmptyState, ErrorNotice, FormError, Loading } from '../components/Status';

const STATUS_TABS: { status: AccountStatus; label: string }[] = [
  { status: 'PENDING', label: 'Waiting for approval' },
  { status: 'ACTIVE', label: 'Active' },
  { status: 'SUSPENDED', label: 'Suspended' },
];

export function SchoolAdminPage() {
  const profile = useProfile();
  return (
    <>
      <header className="page__head">
        <p className="eyebrow">School administration</p>
        <h1 className="display">{profile.school?.name}</h1>
      </header>
      <StudentsPanel />
      <ReportsPanel />
      <PasskeyPanel />
    </>
  );
}

function StudentsPanel() {
  const [status, setStatus] = useState<AccountStatus>('PENDING');
  const students = useResource(
    () => api<{ students: Student[] }>(`/school-admin/students?status=${status}`),
    status,
  );
  const [error, setError] = useState<string | null>(null);

  async function act(studentId: string, action: AccountAction) {
    if (
      action === 'suspend' &&
      !window.confirm('Suspend this student? They will be signed out immediately.')
    )
      return;
    setError(null);
    try {
      await api(`/accounts/${studentId}/status`, { body: { action } });
      students.reload();
    } catch (caught) {
      setError(errorMessage(caught));
    }
  }

  return (
    <section className="panel" aria-labelledby="students-title">
      <h2 id="students-title" className="panel__title">
        Students
      </h2>
      <div className="tabs" role="tablist" aria-label="Filter students by status">
        {STATUS_TABS.map((tab) => (
          <button
            key={tab.status}
            type="button"
            role="tab"
            aria-selected={tab.status === status}
            className="tabs__tab"
            onClick={() => setStatus(tab.status)}
          >
            {tab.label}
          </button>
        ))}
      </div>
      {students.isLoading && !students.data && <Loading label="Loading students" />}
      {students.error != null && <ErrorNotice error={students.error} onRetry={students.reload} />}
      {error && (
        <p className="notice notice--error" role="alert">
          {error}
        </p>
      )}
      {students.data?.students.length === 0 && <EmptyState title="No students here" />}
      <ul className="list">
        {students.data?.students.map((student) => (
          <li key={student.id} className="list__row">
            <span>
              <strong>{student.displayName}</strong>{' '}
              <span className="mono muted">@{student.username}</span>
              <span className="mono muted"> · joined {formatDate(student.createdAt)}</span>
            </span>
            <AccountActions
              status={student.status}
              onAction={(action) => void act(student.id, action)}
            />
          </li>
        ))}
      </ul>
    </section>
  );
}

function PasskeyPanel() {
  const [passkey, setPasskey] = useState('');
  const [error, setError] = useState<unknown>(null);
  const [isSaved, setIsSaved] = useState(false);

  async function save(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setIsSaved(false);
    try {
      await api('/school-admin/passkey', { method: 'PUT', body: { passkey } });
      setPasskey('');
      setIsSaved(true);
    } catch (caught) {
      setError(caught);
    }
  }

  return (
    <section className="panel" aria-labelledby="passkey-title">
      <h2 id="passkey-title" className="panel__title">
        School passkey
      </h2>
      <p className="muted">
        Everyone at your school needs this to register and sign in. Change it if it leaks, then
        share the new one with your students.
      </p>
      <form className="row" onSubmit={save}>
        <input
          type="password"
          aria-label="New school passkey"
          minLength={8}
          required
          placeholder="New passkey (8+ characters)"
          value={passkey}
          onChange={(event) => setPasskey(event.target.value)}
          autoComplete="new-password"
        />
        <button type="submit" className="button button--primary">
          Change passkey
        </button>
      </form>
      <FormError error={error} />
      {isSaved && (
        <p className="notice notice--success" role="status">
          Passkey changed.
        </p>
      )}
    </section>
  );
}
