import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import Auth from '../Auth';
import { useAuth } from '../../hooks/useAuth';

export default function AuthPage({ mode = 'login' }) {
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const requestedDestination = location.state?.from;
  const returnTo = typeof requestedDestination === 'string'
    && requestedDestination.startsWith('/')
    && !requestedDestination.startsWith('//')
    ? requestedDestination
    : '/explore';

  if (isAuthenticated) {
    return <Navigate to={returnTo} replace />;
  }

  return (
    <Auth
      key={mode}
      isPage
      initialMode={mode}
      onClose={() => navigate(returnTo, { replace: true })}
      onModeChange={(nextMode) => navigate(nextMode === 'register' ? '/register' : '/login')}
    />
  );
}
