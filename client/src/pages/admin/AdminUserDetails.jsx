import { useEffect, useState } from 'react';
import { ArrowLeft, Heart, ListMusic, Music2, ShieldCheck, Trash2, UserCheck, UserX } from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import Button from '../../components/common/Button';
import DataTable from '../../components/common/DataTable';
import PageHeader from '../../components/common/PageHeader';
import { useAuth } from '../../hooks/useAuth';
import {
  deleteAdminUser,
  getAdminUser,
  getAdminUserFavourites,
  getAdminUserPlaylists,
  updateAdminUserStatus,
} from '../../services/adminService';
import { confirmAction, showError, showSuccess } from '../../utils/alerts';
import { AdminError, Pagination } from './AdminShared';
import { formatDate, formatNumber } from './adminUtils';

const TABS = [['overview', 'Overview'], ['playlists', 'Playlists'], ['favourites', 'Favourites']];

export default function AdminUserDetails() {
  const { userId } = useParams();
  const navigate = useNavigate();
  const { user: currentAdmin } = useAuth();
  const [data, setData] = useState(null);
  const [tab, setTab] = useState('overview');
  const [tabData, setTabData] = useState(null);
  const [page, setPage] = useState(1);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  const [isLoading, setIsLoading] = useState(true);

  const refreshUser = async () => {
    setIsLoading(true);
    setError('');
    try { setData(await getAdminUser(userId)); }
    catch (requestError) { setError(requestError.response?.data?.error || 'Could not load account details.'); }
    finally { setIsLoading(false); }
  };

  useEffect(() => {
    let current = true;
    getAdminUser(userId)
      .then((result) => { if (current) { setData(result); setError(''); } })
      .catch((requestError) => { if (current) setError(requestError.response?.data?.error || 'Could not load account details.'); })
      .finally(() => { if (current) setIsLoading(false); });
    return () => { current = false; };
  }, [retry, userId]);

  useEffect(() => {
    let isCurrent = true;
    if (tab === 'playlists') {
      getAdminUserPlaylists(userId, { page, limit: 10 })
        .then((result) => { if (isCurrent) setTabData(result); })
        .catch((requestError) => { if (isCurrent) setError(requestError.response?.data?.error || 'Could not load playlists.'); });
    }
    if (tab === 'favourites') {
      getAdminUserFavourites(userId, { page, limit: 10 })
        .then((result) => { if (isCurrent) setTabData(result); })
        .catch((requestError) => { if (isCurrent) setError(requestError.response?.data?.error || 'Could not load favourites.'); });
    }
    return () => { isCurrent = false; };
  }, [page, tab, userId]);

  const changeStatus = async () => {
    if (!data?.user) return;
    const nextStatus = data.user.status === 'SUSPENDED' ? 'ACTIVE' : 'SUSPENDED';
    const result = await confirmAction({
      title: nextStatus === 'SUSPENDED' ? 'Suspend this account?' : 'Reactivate this account?',
      text: `${data.user.username} ${nextStatus === 'SUSPENDED' ? 'will lose access to protected services.' : 'will regain access to protected services.'}`,
      confirmText: nextStatus === 'SUSPENDED' ? 'Suspend account' : 'Reactivate account',
      danger: nextStatus === 'SUSPENDED',
    });
    if (!result.isConfirmed) return;
    try {
      await updateAdminUserStatus(userId, nextStatus);
      await showSuccess(nextStatus === 'SUSPENDED' ? 'Account suspended' : 'Account reactivated');
      await refreshUser();
    } catch (requestError) { await showError('Action failed', requestError.response?.data?.error || 'Try again.'); }
  };

  const removeUser = async () => {
    const result = await confirmAction({
      title: 'Delete this account permanently?',
      text: 'The account, playlists, favourites, and listening history will be removed. The admin audit record is retained.',
      confirmText: 'Delete account', danger: true,
    });
    if (!result.isConfirmed) return;
    try {
      await deleteAdminUser(userId);
      await showSuccess('Account deleted');
      navigate('/admin/users', { replace: true });
    } catch (requestError) { await showError('Could not delete account', requestError.response?.data?.error || 'Try again.'); }
  };

  if (isLoading || String(data?.user.id) !== String(userId)) return <div className="admin-loading" role="status">Loading account…</div>;
  if (error && !data) return <AdminError message={error} onRetry={() => setRetry((value) => value + 1)} />;
  if (!data) return null;

  const { user, summary } = data;
  const isSelf = String(currentAdmin?._id) === String(userId);
  const savedPlaylists = tabData?.items || [];
  const favourites = tabData?.items || [];

  return (
    <div className="admin-page">
      <Link className="admin-back-link" to="/admin/users"><ArrowLeft size={16} /> All users</Link>
      <PageHeader
        title={user.username}
        subtitle={`Registered ${formatDate(user.createdAt)} · ${user.email}`}
        action={<div className="admin-header-actions">
          <span className={`admin-status-pill ${user.status === 'SUSPENDED' ? 'is-suspended' : 'is-active'}`}>{user.status}</span>
          <Button variant="outline-light" size="sm" disabled={isSelf} onClick={changeStatus}>{user.status === 'SUSPENDED' ? <><UserCheck size={15} /> Reactivate</> : <><UserX size={15} /> Suspend</>}</Button>
          <Button variant="outline-light" size="sm" className="admin-danger-button" disabled={isSelf} onClick={removeUser}><Trash2 size={15} /> Delete</Button>
        </div>}
      />
      {error && <AdminError message={error} onRetry={() => setRetry((value) => value + 1)} />}
      <div className="admin-user-facts">
        <article><ListMusic size={18} /><span>Playlists<strong>{formatNumber(summary.playlistCount)}</strong></span></article>
        <article><Heart size={18} /><span>Favourite saves<strong>{formatNumber(summary.favouriteCount)}</strong></span></article>
        <article><Music2 size={18} /><span>Listening events<strong>{formatNumber(summary.listeningEvents)}</strong></span></article>
        <article><ShieldCheck size={18} /><span>Last active<strong>{formatDate(summary.lastActive)}</strong></span></article>
      </div>
      <div className="admin-tabs" role="tablist" aria-label="User details">
        {TABS.map(([key, label]) => <button key={key} type="button" role="tab" aria-selected={tab === key} className={tab === key ? 'active' : ''} onClick={() => { setTab(key); setTabData(null); setPage(1); }}>{label}</button>)}
      </div>
      {tab === 'overview' && (
        <div className="admin-data-grid">
          <section className="admin-panel">
            <div className="admin-panel-heading"><div><h2>Account information</h2><p>Administrative account details only.</p></div></div>
            <dl className="admin-user-definition"><div><dt>Username</dt><dd>{user.username}</dd></div><div><dt>Email</dt><dd>{user.email}</dd></div><div><dt>Role</dt><dd>{user.role}</dd></div><div><dt>Status</dt><dd>{user.status}</dd></div><div><dt>Joined</dt><dd>{formatDate(user.createdAt)}</dd></div><div><dt>Last recorded listening activity</dt><dd>{formatDate(summary.lastActive)}</dd></div></dl>
          </section>
          <section className="admin-panel">
            <div className="admin-panel-heading"><div><h2>Recently played</h2><p>Playback-start events, not proof of full-song completion.</p></div></div>
            <ul className="admin-track-list">{data.recentlyPlayed.length ? data.recentlyPlayed.map((track) => <li key={track._id}>{track.artwork && <img src={track.artwork} alt="" />}<span><strong>{track.title}</strong><small>{track.artist}</small></span><time>{formatDate(track.playedAt)}</time></li>) : <li className="admin-empty">No listening events recorded.</li>}</ul>
          </section>
        </div>
      )}
      {tab === 'playlists' && <section className="admin-panel">
        {tabData ? savedPlaylists.length ? savedPlaylists.map((playlist) => <article className="admin-inspected-playlist" key={playlist.id}><header><strong>{playlist.name}</strong><span>{playlist.tracks.length} tracks · created {formatDate(playlist.createdAt)}</span></header><ul>{playlist.tracks.map((track) => <li key={track._id || track.spotifyId}><span>{track.title}</span><small>{track.artist}</small></li>)}</ul></article>) : <p className="admin-empty">No playlists saved.</p> : <p className="admin-loading">Loading playlists…</p>}
        {tabData && <Pagination page={tabData.page} pageCount={tabData.pageCount} total={tabData.total} onChange={setPage} />}
      </section>}
      {tab === 'favourites' && <section className="admin-panel">
        {tabData ? <DataTable className="admin-table" caption={`${user.username} favourite tracks`} rows={favourites} columns={[
          { key: 'title', header: 'Track', render: (row) => <span className="admin-track-cell">{row.artwork && <img src={row.artwork} alt="" />}{row.title}<small>{row.artist}</small></span> },
          { key: 'addedAt', header: 'Saved', render: (row) => formatDate(row.addedAt) },
        ]} emptyMessage="No favourite tracks saved." /> : <p className="admin-loading">Loading favourites…</p>}
        {tabData && <Pagination page={tabData.page} pageCount={tabData.pageCount} total={tabData.total} onChange={setPage} />}
      </section>}
    </div>
  );
}
