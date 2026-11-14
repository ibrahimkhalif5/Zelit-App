// Navigation and User Profile
import { Disc, Flame, Heart, LogIn, LogOut, Menu, Moon, ShieldCheck, Sun, User, UserPlus, X } from 'lucide-react';
import { NavLink } from 'react-router-dom';
import { useState } from 'react';
import Button from './common/Button';

export default function Navbar({ onLoginClick, user, onLogout, onRestrictedClick, theme, onToggleTheme }) {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const handleRestrictedClick = (event, featureName) => {
    if (!user) {
      event.preventDefault();
      onRestrictedClick(featureName);
    }
    setIsMenuOpen(false);
  };

  const closeMenu = () => setIsMenuOpen(false);

  return (
    <nav className={`app-navbar${isMenuOpen ? ' is-menu-open' : ''}`}>
      <NavLink className="navbar-brand app-brand" to="/" aria-label="ZELIT home" onClick={closeMenu}>
        <img className="navbar-logo" src="/zelit-logo.jpeg" alt="" />
        <span className="navbar-brand-name">ZELIT</span>
      </NavLink>

      <button className="navbar-menu-toggle" type="button" aria-expanded={isMenuOpen} aria-controls="primary-navigation" onClick={() => setIsMenuOpen((open) => !open)} aria-label={isMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}>
        {isMenuOpen ? <X size={22} /> : <Menu size={22} />}
      </button>

      <div className={`navbar-actions${isMenuOpen ? ' is-open' : ''}`} id="primary-navigation">
        <NavLink
          className={({ isActive }) => `navbar-link${isActive ? ' active' : ''}`}
          to="/explore"
          onClick={closeMenu}
        >
          <Disc size={18}/> Explore
        </NavLink>

        <NavLink
          className={({ isActive }) => `navbar-link${isActive ? ' active' : ''}`}
          to="/trending"
          onClick={closeMenu}
        >
          <Flame size={18}/> Trending
        </NavLink>

        <NavLink
          className={({ isActive }) => `navbar-link${isActive ? ' active' : ''}`}
          to="/playlists"
          onClick={(event) => handleRestrictedClick(event, 'Playlists')}
        >
          <Heart size={18}/> Playlists
        </NavLink>

        {user?.role === 'ADMIN' && <NavLink className={({ isActive }) => `navbar-link${isActive ? ' active' : ''}`} to="/admin" onClick={closeMenu}><ShieldCheck size={18} /> Admin</NavLink>}

        <button
          className="theme-toggle"
          type="button"
          onClick={() => { onToggleTheme(); closeMenu(); }}
          aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
          title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
        >
          {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
        </button>

        {user ? (
          <div className="navbar-user-actions">
            <NavLink className="navbar-username" to="/profile" aria-label="Open your profile" onClick={closeMenu}>
              <User size={16} /> {user.username}
            </NavLink>
            <Button variant="outline-light" size="sm" className="navbar-button navbar-logout" onClick={() => { closeMenu(); onLogout(); }}>
              <LogOut size={16}/> Logout
            </Button>
          </div>
        ) : (
          <>
            <Button className="navbar-button navbar-login" onClick={() => { closeMenu(); onLoginClick(); }}>
              <LogIn size={16}/> Login
            </Button>
            <NavLink className="navbar-link navbar-register-link" to="/register" onClick={closeMenu}>
              <UserPlus size={16} /> Register
            </NavLink>
          </>
        )}
      </div>
    </nav>
  );
}
