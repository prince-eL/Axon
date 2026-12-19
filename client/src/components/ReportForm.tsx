import { useState, type FormEvent } from 'react';
import { api } from '../api';
import { FormError } from './Status';

interface ReportFormProps {
  targetType: 'post' | 'message';
  targetId: string;
  onClose: () => void;
}

export function ReportForm({ targetType, targetId, onClose }: ReportFormProps) {
  const [reason, setReason] = useState('');
  const [error, setError] = useState<unknown>(null);
  const [isSending, setIsSending] = useState(false);
  const [isSent, setIsSent] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setIsSending(true);
    setError(null);
    try {
      await api('/moderation/reports', { body: { targetType, targetId, reason } });
      setIsSent(true);
    } catch (caught) {
      setError(caught);
    } finally {
      setIsSending(false);
    }
  }

  if (isSent) {
    return (
      <p className="notice notice--success" role="status">
        Thank you. A school administrator will look at this.{' '}
        <button type="button" className="button button--quiet" onClick={onClose}>
          Close
        </button>
      </p>
    );
  }

  return (
    <form className="report" onSubmit={submit}>
      <label className="field">
        <span className="field__label">What is wrong with this {targetType}?</span>
        <textarea
          required
          minLength={3}
          maxLength={500}
          rows={2}
          value={reason}
          onChange={(event) => setReason(event.target.value)}
        />
      </label>
      <FormError error={error} />
      <div className="row">
        <button type="submit" className="button button--primary" disabled={isSending}>
          {isSending ? 'Sending…' : 'Send report'}
        </button>
        <button type="button" className="button button--quiet" onClick={onClose}>
          Cancel
        </button>
      </div>
    </form>
  );
}
