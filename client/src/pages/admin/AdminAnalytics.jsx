import { useEffect, useState } from 'react';
import DataTable from '../../components/common/DataTable';
import PageHeader from '../../components/common/PageHeader';
import { getAdminAnalytics } from '../../services/adminService';
import AdminChart from './AdminChart';
import { AdminError, DateRangeSelect } from './AdminShared';
import { formatNumber } from './adminUtils';

export default function AdminAnalytics() {
  const [range, setRange] = useState('30d');
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let current = true;
    getAdminAnalytics(range)
      .then((result) => { if (current) { setData(result); setError(''); } })
      .catch((requestError) => { if (current) setError(requestError.response?.data?.error || 'Could not load analytics.'); });
    return () => { current = false; };
  }, [range, retry]);

  if (error && !data) return <AdminError message={error} onRetry={() => setRetry((value) => value + 1)} />;
  return (
    <div className="admin-page">
      <PageHeader title="Platform analytics" subtitle="Real listening, favourite, registration, playlist, and artist aggregates." action={<DateRangeSelect value={range} onChange={setRange} />} />
      {error && <AdminError message={error} onRetry={() => setRetry((value) => value + 1)} />}
      {!data ? <div className="admin-loading" role="status">Loading analytics…</div> : <>
        <div className="admin-chart-grid">
          <AdminChart title="Listening activity" description="One event is recorded when playback starts; it is not a completed-listen metric." data={data.listeningActivity} />
          <AdminChart title="Registration trend" data={data.registrations} variant="bar" />
          <AdminChart title="Playlist creation trend" data={data.playlistCreations} variant="bar" />
        </div>
        <div className="admin-data-grid">
          <section className="admin-panel"><div className="admin-panel-heading"><div><h2>Most played tracks</h2><p>Unique listeners are counted separately from play events.</p></div></div><DataTable className="admin-table" rows={data.mostPlayedSongs} columns={[
            { key: 'track', header: 'Track', render: (row) => <span className="admin-track-cell">{row.title}<small>{row.artist}</small></span> },
            { key: 'events', header: 'Listening events', render: (row) => formatNumber(row.listeningEvents) },
            { key: 'listeners', header: 'Unique listeners', render: (row) => formatNumber(row.uniqueListeners) },
          ]} emptyMessage="No listening events in this range." /></section>
          <section className="admin-panel"><div className="admin-panel-heading"><div><h2>Most favourited tracks</h2><p>Unique user-track favourite records.</p></div></div><DataTable className="admin-table" rows={data.mostFavouritedSongs} columns={[
            { key: 'track', header: 'Track', render: (row) => <span className="admin-track-cell">{row.title}<small>{row.artist}</small></span> },
            { key: 'favourites', header: 'Favourite saves', render: (row) => formatNumber(row.favouriteCount) },
          ]} emptyMessage="No favourites in this range." /></section>
          <section className="admin-panel"><div className="admin-panel-heading"><div><h2>Popular artists</h2><p>Ranked by listening events and unique listeners.</p></div></div><DataTable className="admin-table" rows={data.popularArtists} columns={[
            { key: 'artist', header: 'Artist' },
            { key: 'events', header: 'Listening events', render: (row) => formatNumber(row.listeningEvents) },
            { key: 'listeners', header: 'Unique listeners', render: (row) => formatNumber(row.uniqueListeners) },
          ]} emptyMessage="No artist listening activity in this range." /></section>
          <section className="admin-panel"><div className="admin-panel-heading"><div><h2>Most active users</h2><p>Based on recorded player-start events.</p></div></div><DataTable className="admin-table" rows={data.mostActiveUsers} columns={[
            { key: 'username', header: 'User' },
            { key: 'events', header: 'Listening events', render: (row) => formatNumber(row.listeningEvents) },
          ]} emptyMessage="No listening activity in this range." /></section>
        </div>
        <p className="admin-data-definition">Search analytics are not shown: the application does not currently persist reliable search events. All metrics are based on stored user, playlist, favourite, and listening-history records.</p>
      </>}
    </div>
  );
}
