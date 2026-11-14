import {
  Compass,
  Heart,
  History,
  LayoutDashboard,
  ListMusic,
  LogOut,
  Settings,
  UserRound,
} from 'lucide-react';
import { NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import Button from '../../components/common/Button';

const dashboardLinks = [
  { to: '/dashboard', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/dashboard/playlists', label: 'My Playlists', icon: ListMusic },
  { to: '/dashboard/favourites', label: 'Favourites', icon: Heart },
  { to: '/dashboard/history', label: 'Listening History', icon: History },
  { to: '/dashboard/explore', label: 'Explore Music', icon: Compass },
];

export default function DashboardLayout() {
  const { user, logout } = useAuth();

  const renderLinks = (className = '') => (
    <nav className={className} aria-label="User dashboard navigation">
      {dashboardLinks.map(({ to, label, icon: Icon, end }) => (
        <NavLink
          key={to}
          to={to}
          end={end}
          className={({ isActive }) => `dashboard-nav-link${isActive ? ' active' : ''}`}
        >
          <Icon size={18} /> {label}
        </NavLink>
      ))}
    </nav>
  );

  return (
    <section className="user-dashboard-shell">
      <aside className="dashboard-sidebar">
        <div className="dashboard-sidebar-heading">
          <span className="dashboard-sidebar-mark"><LayoutDashboard size={18} /></span>
          <div><strong>Your space</strong><span>Music library</span></div>
        </div>
        {renderLinks('dashboard-sidebar-nav')}
        <div className="dashboard-sidebar-bottom">
          <NavLink className={({ isActive }) => `dashboard-nav-link${isActive ? ' active' : ''}`} to="/dashboard/profile">
            <UserRound size={18} /> Profile Settings
          </NavLink>
          <NavLink className={({ isActive }) => `dashboard-nav-link${isActive ? ' active' : ''}`} to="/dashboard/settings">
            <Settings size={18} /> Account Settings
          </NavLink>
        </div>
      </aside>

      <div className="dashboard-main-column">
        <header className="dashboard-topbar">
          <div className="dashboard-topbar-title">Your dashboard</div>
          <details className="dashboard-mobile-menu">
            <summary>Dashboard menu</summary>
            <div className="dashboard-mobile-menu-popover">
              {renderLinks('dashboard-mobile-nav')}
              <div className="dashboard-mobile-menu-account-links">
                <NavLink className="dashboard-nav-link" to="/dashboard/profile"><UserRound size={18} /> Profile Settings</NavLink>
                <NavLink className="dashboard-nav-link" to="/dashboard/settings"><Settings size={18} /> Account Settings</NavLink>
              </div>
            </div>
          </details>
          <details className="dashboard-profile-menu">
            <summary><span className="dashboard-user-avatar"><UserRound size={17} /></span>{user.username}</summary>
            <div className="dashboard-profile-menu-content">
              <span className="dashboard-profile-role">{user.role}</span>
              <NavLink to="/dashboard/profile"><UserRound size={16} /> Profile</NavLink>
              <Button variant="outline-light" size="sm" onClick={logout}><LogOut size={15} /> Log out</Button>
            </div>
          </details>
        </header>

        <div className="dashboard-content">
          <Outlet />
        </div>
      </div>
    </section>
  );
}
