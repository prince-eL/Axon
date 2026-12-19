import { NavLink, Outlet } from 'react-router-dom';
import { useAuth, useProfile } from '../AuthContext';
import type { Role } from '../types';
import { Icon, type IconName } from './Icon';

interface NavItem {
  to: string;
  label: string;
  icon: IconName;
  roles: Role[];
}

const ALL_ROLES: Role[] = ['STUDENT', 'SCHOOL_ADMIN', 'CENTRAL_ADMIN'];
const SCHOOL_MEMBERS: Role[] = ['STUDENT', 'SCHOOL_ADMIN'];

// Navigation only reflects what the server allows; the API enforces every rule itself.
const NAV_ITEMS: NavItem[] = [
  { to: '/commons', label: 'Commons', icon: 'commons', roles: ALL_ROLES },
  { to: '/school', label: 'My school', icon: 'school', roles: SCHOOL_MEMBERS },
  { to: '/me', label: 'My board', icon: 'board', roles: SCHOOL_MEMBERS },
  { to: '/mail', label: 'Mail', icon: 'mail', roles: SCHOOL_MEMBERS },
  { to: '/school-admin', label: 'School admin', icon: 'shield', roles: ['SCHOOL_ADMIN'] },
  { to: '/central', label: 'Central admin', icon: 'institution', roles: ['CENTRAL_ADMIN'] },
];

export function Layout() {
  const profile = useProfile();
  const { signOut } = useAuth();
  const visibleItems = NAV_ITEMS.filter((item) => item.roles.includes(profile.role));

  return (
    <div className="shell">
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <header className="mast">
        <p className="wordmark">Axon</p>
        <p className="mast__who">
          <span className="mast__name">{profile.displayName}</span>
          <span className="mast__handle">@{profile.username}</span>
          {profile.school && <span className="mast__school">{profile.school.name}</span>}
        </p>
        <nav aria-label="Main" className="mast__nav">
          <ul className="ledger">
            {visibleItems.map((item) => (
              <li key={item.to}>
                <NavLink to={item.to} className="ledger__link">
                  <Icon name={item.icon} />
                  {item.label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
        <button type="button" className="ledger__link mast__signout" onClick={() => void signOut()}>
          <Icon name="logout" />
          Log out
        </button>
      </header>
      <main id="main" className="page" tabIndex={-1}>
        <Outlet />
      </main>
    </div>
  );
}
