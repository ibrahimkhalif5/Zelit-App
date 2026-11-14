import { Activity, ChartNoAxesCombined, LayoutDashboard, LogOut, ShieldCheck, Users } from 'lucide-react';
import { NavLink, Outlet } from 'react-router-dom';
import Button from '../../components/common/Button';
import { useAuth } from '../../hooks/useAuth';

const links = [
  { to: '/admin', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/admin/users', label: 'User management', icon: Users },
  { to: '/admin/analytics', label: 'Analytics', icon: ChartNoAxesCombined },
  { to: '/admin/activity', label: 'Admin activity', icon: Activity },
];

export default function AdminLayout() {
  const { user, logout } = useAuth();
  const nav = (className) => (
    <nav className={className} aria-label="Administrator navigation">
      {links.map(({ to, label, icon: Icon, end }) => (
        <NavLink key={to} end={end} to={to} className={({ isActive }) => `admin-nav-link${isActive ? ' active' : ''}`}>
          <Icon size={18} /> {label}
        </NavLink>
      ))}
    </nav>
  );

  return (
    <section className="admin-shell">
      <aside className="admin-sidebar">
        <div className="admin-brand"><span><ShieldCheck size={20} /></span><div><strong>ZELIT</strong><small>ADMIN CONSOLE</small></div></div>
        {nav('admin-sidebar-nav')}
        <div className="admin-sidebar-footer"><span>Signed in as <strong>{user?.username}</strong></span><Button variant="outline-light" size="sm" onClick={logout}><LogOut size={15} /> Log out</Button></div>
      </aside>
      <div className="admin-main-column">
        <header className="admin-topbar">
          <details className="admin-mobile-menu">
            <summary>Admin menu</summary>
            <div className="admin-mobile-menu-panel">{nav('admin-mobile-nav')}</div>
          </details>
          <div><span className="admin-topbar-label">Platform administration</span><strong>Administrator dashboard</strong></div>
          <span className="admin-role-pill"><ShieldCheck size={14} /> ADMIN</span>
        </header>
        <main className="admin-content"><Outlet /></main>
      </div>
    </section>
  );
}
