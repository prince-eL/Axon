import { useState, type FormEvent, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api';
import { useAuth } from '../AuthContext';
import { useResource } from '../useResource';
import type { SchoolListing } from '../types';
import { FormError } from '../components/Status';
import { Icon } from '../components/Icon';

function AuthFrame({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main className="auth" id="main">
      <section className="auth__intro">
        <p className="wordmark wordmark--large">Axon</p>
        <p className="auth__tagline">
          Letters between schools. Write to students across Uganda and beyond.
        </p>
      </section>
      <section className="auth__card" aria-labelledby="auth-title">
        <h1 id="auth-title" className="display display--small">
          {title}
        </h1>
        {children}
      </section>
    </main>
  );
}

export function LoginPage() {
  const { signIn } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ username: '', password: '', passkey: '' });
  const [error, setError] = useState<unknown>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const update = (field: keyof typeof form) => (value: string) =>
    setForm({ ...form, [field]: value });

  async function submit(event: FormEvent) {
    event.preventDefault();
    setIsSubmitting(true);
    setError(null);
    try {
      await signIn(form);
      navigate('/commons');
    } catch (caught) {
      setError(caught);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <AuthFrame title="Sign in">
      <form className="stack" onSubmit={submit}>
        <TextField
          label="Username"
          value={form.username}
          onChange={update('username')}
          autoComplete="username"
        />
        <TextField
          label="Password"
          type="password"
          value={form.password}
          onChange={update('password')}
          autoComplete="current-password"
        />
        <TextField
          label="School passkey"
          type="password"
          value={form.passkey}
          onChange={update('passkey')}
          hint="Your school administrator gives this to you."
          autoComplete="off"
        />
        <FormError error={error} />
        <button
          type="submit"
          className="button button--primary button--wide"
          disabled={isSubmitting}
        >
          {isSubmitting ? 'Signing in…' : 'Sign in'}
        </button>
      </form>
      <p className="auth__switch">
        New to Axon? <Link to="/register">Create a student account</Link>
      </p>
    </AuthFrame>
  );
}

export function RegisterPage() {
  const schools = useResource(() => api<SchoolListing[]>('/schools'), 'schools');
  const [form, setForm] = useState({
    schoolId: '',
    username: '',
    displayName: '',
    password: '',
    passkey: '',
  });
  const [error, setError] = useState<unknown>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isRegistered, setIsRegistered] = useState(false);
  const update = (field: keyof typeof form) => (value: string) =>
    setForm({ ...form, [field]: value });

  async function submit(event: FormEvent) {
    event.preventDefault();
    setIsSubmitting(true);
    setError(null);
    try {
      await api('/auth/register', { body: form });
      setIsRegistered(true);
    } catch (caught) {
      setError(caught);
    } finally {
      setIsSubmitting(false);
    }
  }

  if (isRegistered) {
    return (
      <AuthFrame title="Almost there">
        <p className="notice notice--success">
          Your account has been created. Your school administrator needs to approve it before you
          can sign in.
        </p>
        <Link to="/login" className="button button--outline button--wide">
          Back to sign in
        </Link>
      </AuthFrame>
    );
  }

  return (
    <AuthFrame title="Create your account">
      <form className="stack" onSubmit={submit}>
        <label className="field">
          <span className="field__label">Your school</span>
          <select
            required
            value={form.schoolId}
            onChange={(event) => update('schoolId')(event.target.value)}
            disabled={!schools.data}
          >
            <option value="">
              {schools.isLoading ? 'Loading schools…' : 'Choose your school'}
            </option>
            {schools.data?.map((school) => (
              <option key={school.id} value={school.id}>
                {school.name}
                {school.district ? ` (${school.district})` : ''}
              </option>
            ))}
          </select>
        </label>
        <FormError error={schools.error} />
        <TextField
          label="Full name"
          value={form.displayName}
          onChange={update('displayName')}
          autoComplete="name"
        />
        <TextField
          label="Username"
          value={form.username}
          onChange={update('username')}
          hint="3 to 30 letters, numbers, dots or underscores. Others write to you using this."
          autoComplete="username"
        />
        <TextField
          label="Password"
          type="password"
          value={form.password}
          onChange={update('password')}
          hint="At least 10 characters."
          autoComplete="new-password"
        />
        <TextField
          label="School passkey"
          type="password"
          value={form.passkey}
          onChange={update('passkey')}
          hint="Ask your school administrator."
          autoComplete="off"
        />
        <FormError error={error} />
        <button
          type="submit"
          className="button button--primary button--wide"
          disabled={isSubmitting}
        >
          {isSubmitting ? 'Creating…' : 'Create account'}
        </button>
      </form>
      <p className="auth__switch">
        Already have an account? <Link to="/login">Sign in</Link>
      </p>
    </AuthFrame>
  );
}

interface TextFieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: 'text' | 'password';
  hint?: string;
  autoComplete?: string;
}

export function TextField({
  label,
  value,
  onChange,
  type = 'text',
  hint,
  autoComplete,
}: TextFieldProps) {
  return (
    <label className="field">
      <span className="field__label">{label}</span>
      <input
        required
        type={type}
        value={value}
        autoComplete={autoComplete}
        onChange={(event) => onChange(event.target.value)}
      />
      {hint && (
        <span className="field__hint">
          <Icon name="info" />
          {hint}
        </span>
      )}
    </label>
  );
}
