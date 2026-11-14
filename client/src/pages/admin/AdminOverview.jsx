import { useEffect, useState } from 'react';
import { Activity, Heart, ListMusic, Music2, UserCheck, UserPlus, UserRound, UserX } from 'lucide-react';
import DataTable from '../../components/common/DataTable';
import PageHeader from '../../components/common/PageHeader';
import { getAdminOverview } from '../../services/adminService';
import AdminChart from './AdminChart';
import { AdminError, DateRangeSelect } from './AdminShared';
import { formatDate, formatNumber } from './adminUtils';

const STAT_CARDS = [
  ['registeredUsers', 'Registered users', UserRound],
  ['activeUsers', 'Active accounts', UserCheck],
  ['suspendedUsers', 'Suspended accounts', UserX],
  ['newRegistrations', 'New registrations', UserPlus, true],
  ['playlists', 'Playlists created', ListMusic],
  ['favouriteTracksSaved', 'Favourite saves', Heart],
  ['listeningEvents', 'Listening events', Activity],
];

export default function AdminOverview() {
  const [range, setRange] = useState('30d');
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    let current = true;
    getAdminOverview(range)
      .then((result) => { if (current) { setData(result); setError(''); } })
      .catch((requestError) => { if (current) setError(requestError.response?.data?.error || 'Could not load platform statistics.'); });
    return () => { current = false; };
  }, [range, retry]);
  const retryLoad = () => setRetry((value) => value + 1);

  if (error && !data) return <AdminError message={error} onRetry={retryLoad} />;

  const totals = data?.totals || {};
  const period = data?.period || {};
  const songs = data?.mostPlayedSongs || [];
  const activeUsers = data?.mostActiveUsers || [];
  const recentUsers = data?.recentUsers || [];
  const activities = data?.recentActivity || [];

  return (
    <div className="admin-page">
      <PageHeader title="Platform overview" subtitle="Live account, library and listening activity from MongoDB." action={<DateRangeSelect value={range} onChange={setRange} />} />
      {error && <AdminError message={error} onRetry={retryLoad} />}
      {!data ? <div className="admin-loading" role="status">Loading platform data…</div> : (
        <>
          <div className="admin-stat-grid">
            {STAT_CARDS.map(([key, label, Icon, isPeriod]) => (
              <article className="admin-stat-card" key={key}>
                <span className="admin-stat-icon"><Icon size={19} /></span>
                <span className="admin-stat-label">{label}{isPeriod && <small> · selected period</small>}</span>
                <strong>{formatNumber(isPeriod ? period[key] : totals[key])}</strong>
              </article>
            ))}
          </div>

          <div className="admin-chart-grid">
            <AdminChart title="Listening activity" description="Playback-start events, not full-song completion." data={data.charts.listeningActivity} />
            <AdminChart title="New registrations" data={data.charts.registrations} variant="bar" />
            <AdminChart title="Playlist creation" data={data.charts.playlistCreations} variant="bar" />
          </div>

          <div className="admin-data-grid">
            <section className="admin-panel">
              <div className="admin-panel-heading"><div><h2>Most played songs</h2><p>Ranks listening events and unique listeners separately.</p></div></div>
              <DataTable
                className="admin-table"
                caption="Most played songs in the selected period"
                rows={songs}
                columns={[
                  { key: 'track', header: 'Track', render: (row) => <span className="admin-track-cell">{row.artwork && <img src={row.artwork} alt="" />}{row.title}<small>{row.artist}</small></span> },
                  { key: 'events', header: 'Events', render: (row) => formatNumber(row.listeningEvents) },
                  { key: 'listeners', header: 'Unique listeners', render: (row) => formatNumber(row.uniqueListeners) },
                ]}
                emptyMessage="No listening events recorded for this period."
              />
            </section>
            <section className="admin-panel">
              <div className="admin-panel-heading"><div><h2>Most active users</h2><p>Ranked by recorded playback-start events.</p></div></div>
              <DataTable className="admin-table" caption="Most active users" rows={activeUsers} columns={[
                { key: 'username', header: 'User', render: (row) => <span className="admin-user-cell">{row.username}<small>{row.status || 'ACTIVE'}</small></span> },
                { key: 'events', header: 'Events', render: (row) => formatNumber(row.listeningEvents) },
                { key: 'lastActive', header: 'Last played', render: (row) => formatDate(row.lastActive) },
              ]} emptyMessage="No listening events recorded for this period." />
            </section>
          </div>

          <div className="admin-data-grid">
            <section className="admin-panel">
              <div className="admin-panel-heading"><div><h2>Recently registered</h2><p>Newest accounts on ZELIT.</p></div></div>
              <DataTable className="admin-table" caption="Recently registered users" rows={recentUsers} columns={[
                { key: 'username', header: 'User', render: (row) => <span className="admin-user-cell">{row.username}<small>{row.email}</small></span> },
                { key: 'status', header: 'Status', render: (row) => row.status || 'ACTIVE' },
                { key: 'createdAt', header: 'Joined', render: (row) => formatDate(row.createdAt) },
              ]} emptyMessage="No accounts are registered yet." />
            </section>
            <section className="admin-panel">
              <div className="admin-panel-heading"><div><h2>Recent admin activity</h2><p>Administrative changes recorded by the platform.</p></div></div>
              <ul className="admin-activity-list">
                {activities.length ? activities.map((item) => (
                  <li key={item._id}><span className="admin-activity-dot" /><div><strong>{item.action.replaceAll('_', ' ')}</strong><small>{item.adminUserId?.username || item.adminUsername} · {item.affectedUsername}</small></div><time>{formatDate(item.createdAt)}</time></li>
                )) : <li className="admin-empty">No administrative actions recorded.</li>}
              </ul>
            </section>
          </div>
          <p className="admin-data-definition"><Music2 size={15} /> Listening events count player-start events. They do not imply that a full track was completed. <Heart size={15} /> Favourite counts represent saved user-track records.</p>
        </>
      )}
    </div>
  );
}
