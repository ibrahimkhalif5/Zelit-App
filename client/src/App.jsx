
import { useState } from 'react';
import { BrowserRouter } from 'react-router-dom';
import Auth from './pages/Auth';
import MainRouter from './routes/MainRouter';
import { AudioProvider } from './context/AudioContext';
import { AuthProvider } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { useAuth } from './hooks/useAuth';
import { useTheme } from './hooks/useTheme';
import { promptForAccount } from './utils/alerts';

function AppContent() {
  const [showAuth, setShowAuth] = useState(false);
  const { user, isLoading, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();

  const handleRestrictedClick = async (message) => {
    const result = await promptForAccount(message);
    if (result.isConfirmed) setShowAuth(true);
  };

  return (
    <div className="app-shell">
      {showAuth && (
        <Auth
          onClose={() => setShowAuth(false)}
        />
      )}

      <MainRouter
        user={user}
        isLoading={isLoading}
        setShowAuth={setShowAuth}
        handleLogout={logout}
        setAlertMessage={handleRestrictedClick}
        theme={theme}
        onToggleTheme={toggleTheme}
      />
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <ThemeProvider>
          <AudioProvider>
            <AppContent />
          </AudioProvider>
        </ThemeProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
