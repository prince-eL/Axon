import type { AccountStatus } from '../types';

type AccountAction = 'approve' | 'reject' | 'suspend' | 'reinstate';

const ACTIONS_BY_STATUS: Record<
  AccountStatus,
  { action: AccountAction; label: string; isPrimary: boolean }[]
> = {
  PENDING: [
    { action: 'approve', label: 'Approve', isPrimary: true },
    { action: 'reject', label: 'Reject', isPrimary: false },
  ],
  ACTIVE: [{ action: 'suspend', label: 'Suspend', isPrimary: false }],
  SUSPENDED: [{ action: 'reinstate', label: 'Reinstate', isPrimary: false }],
  REJECTED: [],
};

interface AccountActionsProps {
  status: AccountStatus;
  onAction: (action: AccountAction) => void;
}

export function AccountActions({ status, onAction }: AccountActionsProps) {
  return (
    <span className="row">
      {ACTIONS_BY_STATUS[status].map(({ action, label, isPrimary }) => (
        <button
          key={action}
          type="button"
          className={`button ${isPrimary ? 'button--primary' : 'button--outline'}`}
          onClick={() => onAction(action)}
        >
          {label}
        </button>
      ))}
    </span>
  );
}

export type { AccountAction };
