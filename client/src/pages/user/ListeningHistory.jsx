import { useEffect, useState } from 'react';
import { History, Music2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import Button from '../../components/common/Button';
import EmptyState from '../../components/common/EmptyState';
import ErrorMessage from '../../components/common/ErrorMessage';
import PageHeader from '../../components/common/PageHeader';
import { getListeningHistory } from '../../services/userLibraryService';

const formatPlayedAt = (value) => {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? 'Date unavailable' : new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(date);
};

export default function ListeningHistory() {
  const [history, setHistory] = useState({ items: [], page: 1, pageCount: 0, total: 0 });
  const [page, setPage] = useState(1);
  const [loadedPage, setLoadedPage] = useState(null);
  const [error, setError] = useState('');
  const isLoading = loadedPage !== page;

  useEffect(() => {
    let isCurrent = true;
    getListeningHistory({ page, limit: 20 })
      .then((result) => {
        if (isCurrent) {
          setHistory(result);
          setError('');
          setLoadedPage(page);
        }
      })
      .catch((requestError) => {
        if (isCurrent) {
          setError(requestError.response?.data?.error || 'Unable to load your listening history.');
          setLoadedPage(page);
        }
      });
    return () => { isCurrent = false; };
  }, [page]);

  return (
    <main className="dashboard-page">
      <PageHeader title="Listening history" subtitle="Playback starts recorded for your account." />
      {error && <ErrorMessage title="History unavailable">{error}</ErrorMessage>}
      {isLoading ? (
        <div className="dashboard-inline-loading" role="status">Loading your listening history…</div>
      ) : history.items.length ? (
        <div className="history-list">
          {history.items.map((entry) => (
            <div className="history-row" key={entry._id}>
              <img src={entry.artwork || '/music-artwork-placeholder.svg'} alt="" onError={(event) => { event.currentTarget.src = '/music-artwork-placeholder.svg'; }} />
              <div className="history-row-copy">
                {entry.trackId
                  ? <Link to={`/tracks/${entry.trackId}`}><strong>{entry.title}</strong></Link>
                  : <strong>{entry.title}</strong>}
                <span>{entry.artist}</span>
              </div>
              <time dateTime={entry.playedAt}>{formatPlayedAt(entry.playedAt)}</time>
            </div>
          ))}
          <div className="history-pagination">
            <span>{history.total} listening events</span>
            <div>
              <Button variant="outline-light" size="sm" disabled={page <= 1} onClick={() => setPage((value) => value - 1)}>Previous</Button>
              <span>Page {history.page} of {Math.max(history.pageCount, 1)}</span>
              <Button variant="outline-light" size="sm" disabled={page >= history.pageCount} onClick={() => setPage((value) => value + 1)}>Next</Button>
            </div>
          </div>
        </div>
      ) : error ? null : (
        <EmptyState icon={history.total ? <History size={20} /> : <Music2 size={20} />} title="No listening history yet" description="Start playback while signed in and your listening events will appear here." />
      )}
    </main>
  );
}
