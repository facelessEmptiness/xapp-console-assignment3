import { NavLink } from 'react-router-dom';
import { useAuth } from '../../features/auth';
import { can, type AccessAction } from '../../shared/model/access';

const LINKS: { to: string; label: string; action?: AccessAction }[] = [
  { to: '/dashboard', label: 'Dashboard' },
  { to: '/events', label: 'Event log', action: 'viewEventLog' },
  { to: '/xapps', label: 'xApps' },
  { to: '/profile', label: 'Profile' },
  { to: '/settings', label: 'Settings' },
];

export function Sidebar() {
  const { role } = useAuth();
  const links = LINKS.filter(({ action }) => !action || can(role, action));
  return (
    <aside className="app-sidebar">
      <div className="sidebar-brand">
        <span className="sidebar-logo" aria-hidden="true">
          ◆
        </span>
        <span>xApp Security</span>
      </div>
      <nav className="sidebar-nav" aria-label="Main">
        {links.map((l) => (
          <NavLink
            key={l.to}
            to={l.to}
            className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}
          >
            {l.label}
          </NavLink>
        ))}
      </nav>
    </aside>
  );
}
