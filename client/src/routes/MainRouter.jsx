

import { Routes, Route, Navigate, useSearchParams } from 'react-router-dom';
import Home from '../pages/Home';
import Discover from '../pages/Discover';
import Playlists from '../pages/Playlists';
import Layout from '../components/Layout';
import About from '../pages/public/About';
import SongDetails from '../pages/public/SongDetails';
import ArtistDetails from '../pages/public/ArtistDetails';
import AlbumDetails from '../pages/public/AlbumDetails';
import AuthPage from '../pages/auth/AuthPage';
import AdminLayout from '../pages/admin/AdminLayout';
import AdminOverview from '../pages/admin/AdminOverview';
import AdminUsers from '../pages/admin/AdminUsers';
import AdminUserDetails from '../pages/admin/AdminUserDetails';
import AdminAnalytics from '../pages/admin/AdminAnalytics';
import AdminActivity from '../pages/admin/AdminActivity';
import Profile from '../pages/user/Profile';
import DashboardLayout from '../pages/user/DashboardLayout';
import Overview from '../pages/user/Overview';
import Favourites from '../pages/user/Favourites';
import ListeningHistory from '../pages/user/ListeningHistory';
import AccountSettings from '../pages/user/AccountSettings';
import ProtectedRoute from './ProtectedRoute';

const SearchResultsRoute = () => {
  const [searchParams] = useSearchParams();
  return searchParams.get('q')?.trim()
    ? <Discover mode="search" />
    : <Navigate to="/explore" replace />;
};

export default function MainRouter({ user, isLoading, setShowAuth, handleLogout, setAlertMessage, theme, onToggleTheme }) {
  return (
    <Routes>
      <Route 
        path="/" 
        element={
          <Layout 
            user={user} 
            onLoginClick={() => setShowAuth(true)} 
            onLogout={handleLogout} 
            onRestrictedClick={setAlertMessage}
            theme={theme}
            onToggleTheme={onToggleTheme}
          />
        }
      >
        <Route
          index
          element={user ? <Navigate to="/explore" replace /> : <Home onGetStarted={() => setShowAuth(true)} />}
        />
        <Route path="explore" element={<Discover mode="explore" />} />
        <Route path="trending" element={<Discover mode="trending" />} />
        <Route path="search" element={<SearchResultsRoute />} />
        <Route path="discover" element={<Navigate to="/explore" replace />} />
        <Route path="tracks/:trackId" element={<SongDetails />} />
        <Route path="artists/:artistId" element={<ArtistDetails />} />
        <Route path="albums/:albumId" element={<AlbumDetails />} />
        <Route path="about" element={<About />} />
        <Route path="login" element={!isLoading && user ? <Navigate to="/explore" replace /> : <AuthPage mode="login" />} />
        <Route path="register" element={!isLoading && user ? <Navigate to="/explore" replace /> : <AuthPage mode="register" />} />
        <Route
          path="dashboard"
          element={(
            <ProtectedRoute user={user} isLoading={isLoading} roles={['USER', 'ADMIN']}>
              <DashboardLayout />
            </ProtectedRoute>
          )}
        >
          <Route index element={<Overview />} />
          <Route path="playlists" element={<Playlists />} />
          <Route path="favourites" element={<Favourites />} />
          <Route path="history" element={<ListeningHistory />} />
          <Route path="explore" element={<Discover mode="explore" />} />
          <Route path="profile" element={<Profile />} />
        <Route path="settings" element={<AccountSettings />} />
        </Route>
        <Route
          path="admin"
          element={(
            <ProtectedRoute user={user} isLoading={isLoading} roles={['ADMIN']}>
              <AdminLayout />
            </ProtectedRoute>
          )}
        >
          <Route index element={<AdminOverview />} />
          <Route path="users" element={<AdminUsers />} />
          <Route path="users/:userId" element={<AdminUserDetails />} />
          <Route path="analytics" element={<AdminAnalytics />} />
          <Route path="activity" element={<AdminActivity />} />
        </Route>
        <Route path="profile" element={<Navigate to="/dashboard/profile" replace />} />
        <Route path="playlists" element={<Navigate to="/dashboard/playlists" replace />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}
