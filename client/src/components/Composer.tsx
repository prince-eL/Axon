import { useState, type FormEvent } from 'react';
import { FormError } from './Status';

interface ComposerProps {
  label: string;
  placeholder: string;
  maxLength: number;
  onSubmit: (body: string) => Promise<void>;
}

/** A single-textarea form that clears itself only after the send succeeds, so nothing typed is lost. */
export function Composer({ label, placeholder, maxLength, onSubmit }: ComposerProps) {
  const [body, setBody] = useState('');
  const [error, setError] = useState<unknown>(null);
  const [isSending, setIsSending] = useState(false);
  const remaining = maxLength - body.length;

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!body.trim()) return;
    setIsSending(true);
    setError(null);
    try {
      await onSubmit(body.trim());
      setBody('');
    } catch (caught) {
      setError(caught);
    } finally {
      setIsSending(false);
    }
  }

  return (
    <form className="composer" onSubmit={submit}>
      <label className="field">
        <span className="field__label">{label}</span>
        <textarea
          rows={3}
          maxLength={maxLength}
          placeholder={placeholder}
          value={body}
          onChange={(event) => setBody(event.target.value)}
        />
      </label>
      <FormError error={error} />
      <div className="row row--spread">
        <span className="mono muted" aria-live="polite">
          {remaining < 200 ? `${remaining} characters left` : ''}
        </span>
        <button
          type="submit"
          className="button button--primary"
          disabled={isSending || !body.trim()}
        >
          {isSending ? 'Posting…' : 'Post'}
        </button>
      </div>
    </form>
  );
}
