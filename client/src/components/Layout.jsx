
import { Outlet } from 'react-router-dom';
import Navbar from './Navbar';
import Player from './Player';
import Footer from './layout/Footer';
import { useAudio } from '../hooks/useAudio';

export default function Layout({ user, onLoginClick, onLogout, onRestrictedClick, theme, onToggleTheme }) {
  const { currentTrack } = useAudio();
  return (
    <div className={`layout-shell${currentTrack ? ' has-player' : ''}`}>
      <Navbar
        onLoginClick={onLoginClick}
        user={user}
        onLogout={onLogout}
        onRestrictedClick={onRestrictedClick}
        theme={theme}
        onToggleTheme={onToggleTheme}
      />

      <div className="main-content-window">
        <Outlet />
      </div>

      <Footer />
      <Player />
    </div>
  );
}
