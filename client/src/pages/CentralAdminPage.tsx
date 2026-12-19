import { useState, type FormEvent } from 'react';
import { api, errorMessage } from '../api';
import { useResource } from '../useResource';
import { formatDate } from '../format';
import type { AccountStatus, Role } from '../types';
import { AccountActions, type AccountAction } from '../components/AccountActions';
import { ReportsPanel } from '../components/ReportsPanel';
import { TextField } from './AuthPages';
import { Icon } from '../components/Icon';
import { EmptyState, ErrorNotice, FormError, Loading } from '../components/Status';

interface SchoolRow {
  id: string;
  name: string;
  district: string | null;
  country: string;
  memberCount: number;
}

interface Member {
  id: string;
  username: string;
  displayName: string;
  role: Role;
  status: AccountStatus;
}

interface AuditEntry {
  id: string;
  action: string;
  outcome: 'SUCCESS' | 'FAILURE';
  actor: string;
  targetType: string | null;
  createdAt: string;
}

export function CentralAdminPage() {
  const schools = useResource(() => api<SchoolRow[]>('/central/schools'), 'schools');

  return (
    <>
      <header className="page__head">
        <p className="eyebrow">Central administration</p>
        <h1 className="display">All schools</h1>
      </header>
      <section className="panel" aria-labelledby="schools-title">
        <h2 id="schools-title" className="panel__title">
          Schools on Axon
        </h2>
        {schools.isLoading && !schools.data && <Loading label="Loading schools" />}
        {schools.error != null && <ErrorNotice error={schools.error} onRetry={schools.reload} />}
        {schools.data?.length === 0 && (
          <EmptyState title="No schools yet">Add the first school below.</EmptyState>
        )}
        <ul className="list">
          {schools.data?.map((school) => (
            <li key={school.id}>
              <SchoolMembers school={school} />
            </li>
          ))}
        </ul>
        <NewSchoolForm onCreated={schools.reload} />
      </section>
      <ReportsPanel />
      <AuditPanel />
    </>
  );
}

function SchoolMembers({ school }: { school: SchoolRow }) {
  const [isOpen, setIsOpen] = useState(false);
  const members = useResource(
    () => (isOpen ? api<Member[]>(`/central/schools/${school.id}/members`) : Promise.resolve([])),
    `${school.id}-${isOpen}`,
  );
  const [error, setError] = useState<string | null>(null);

  async function act(memberId: string, action: AccountAction) {
    setError(null);
    try {
      await api(`/accounts/${memberId}/status`, { body: { action } });
      members.reload();
    } catch (caught) {
      setError(errorMessage(caught));
    }
  }

  return (
    <details className="school-row" onToggle={(event) => setIsOpen(event.currentTarget.open)}>
      <summary>
        <strong>{school.name}</strong>
        <span className="school-row__meta">
          {school.district ?? school.country} · {school.memberCount}{' '}
          {school.memberCount === 1 ? 'member' : 'members'}
        </span>
      </summary>
      {error && (
        <p className="notice notice--error" role="alert">
          {error}
        </p>
      )}
      {members.isLoading && <Loading label="Loading members" />}
      <ul className="list">
        {members.data?.map((member) => (
          <li key={member.id} className="list__row">
            <span>
              <strong>{member.displayName}</strong>{' '}
              <span className="mono muted">
                @{member.username} · {member.role.replace('_', ' ').toLowerCase()} ·{' '}
                {member.status.toLowerCase()}
              </span>
            </span>
            <AccountActions
              status={member.status}
              onAction={(action) => void act(member.id, action)}
            />
          </li>
        ))}
      </ul>
    </details>
  );
}

const EMPTY_SCHOOL_FORM = {
  name: '',
  district: '',
  passkey: '',
  adminUsername: '',
  adminDisplayName: '',
  adminPassword: '',
};

function NewSchoolForm({ onCreated }: { onCreated: () => void }) {
  const [form, setForm] = useState(EMPTY_SCHOOL_FORM);
  const [error, setError] = useState<unknown>(null);
  const [createdName, setCreatedName] = useState<string | null>(null);
  const update = (field: keyof typeof form) => (value: string) =>
    setForm({ ...form, [field]: value });

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    try {
      await api('/central/schools', {
        body: {
          name: form.name,
          district: form.district || undefined,
          passkey: form.passkey,
          admin: {
            username: form.adminUsername,
            displayName: form.adminDisplayName,
            password: form.adminPassword,
          },
        },
      });
      setCreatedName(form.name);
      setForm(EMPTY_SCHOOL_FORM);
      onCreated();
    } catch (caught) {
      setError(caught);
    }
  }

  return (
    <div className="panel__section" role="group" aria-labelledby="new-school-title">
      <h2 id="new-school-title" className="panel__title">
        Add a school
      </h2>
      <form className="grid-form" onSubmit={submit}>
        <TextField label="School name" value={form.name} onChange={update('name')} />
        <label className="field">
          <span className="field__label">District</span>
          <input
            value={form.district}
            onChange={(event) => update('district')(event.target.value)}
          />
        </label>
        <TextField
          label="School passkey"
          type="password"
          value={form.passkey}
          onChange={update('passkey')}
          hint="A unique key for this school, at least 8 characters. Share it securely."
          autoComplete="new-password"
        />
        <TextField
          label="Admin username"
          value={form.adminUsername}
          onChange={update('adminUsername')}
          autoComplete="off"
        />
        <TextField
          label="Admin full name"
          value={form.adminDisplayName}
          onChange={update('adminDisplayName')}
          autoComplete="off"
        />
        <TextField
          label="Admin password"
          type="password"
          value={form.adminPassword}
          onChange={update('adminPassword')}
          hint="At least 10 characters."
          autoComplete="new-password"
        />
        <div className="grid-form__wide">
          <FormError error={error} />
          {createdName && (
            <p className="notice notice--success" role="status">
              {createdName} has been added.
            </p>
          )}
          <button type="submit" className="button button--primary">
            <Icon name="plus" />
            Add school
          </button>
        </div>
      </form>
    </div>
  );
}

function AuditPanel() {
  const audit = useResource(() => api<{ entries: AuditEntry[] }>('/central/audit'), 'audit');
  return (
    <section className="panel" aria-labelledby="audit-title">
      <h2 id="audit-title" className="panel__title">
        Audit log
      </h2>
      {audit.isLoading && !audit.data && <Loading label="Loading audit log" />}
      {audit.error != null && <ErrorNotice error={audit.error} onRetry={audit.reload} />}
      <div className="table-wrap">
        <table className="table">
          <thead>
            <tr>
              <th scope="col">When</th>
              <th scope="col">Who</th>
              <th scope="col">Action</th>
              <th scope="col">Result</th>
            </tr>
          </thead>
          <tbody>
            {audit.data?.entries.map((entry) => (
              <tr key={entry.id}>
                <td className="mono">{formatDate(entry.createdAt)}</td>
                <td className="mono">{entry.actor}</td>
                <td className="mono">{entry.action}</td>
                <td>
                  <span className={`outcome outcome--${entry.outcome.toLowerCase()}`}>
                    {entry.outcome === 'SUCCESS' ? '✓ Success' : '✕ Failed'}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
