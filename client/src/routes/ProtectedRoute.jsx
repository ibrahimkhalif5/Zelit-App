import { Navigate, useLocation } from 'react-router-dom';
import { hasAnyRole } from '../utils/routeAccess';

export default function ProtectedRoute({ user, isLoading, roles, children }) {
  const location = useLocation();

  if (isLoading) {
    return <div className="auth-check" role="status">Checking your session…</div>;
  }

  if (!user) {
    return <Navigate to="/login" replace state={{ from: `${location.pathname}${location.search}` }} />;
  }

  if (!hasAnyRole(user.role, roles)) {
    return <Navigate to="/explore" replace />;
  }

  return children;
}
