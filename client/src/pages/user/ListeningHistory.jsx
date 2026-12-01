import { useEffect, useRef, useState } from 'react';
import { History, Music2, Trash2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import Button from '../../components/common/Button';
import EmptyState from '../../components/common/EmptyState';
import ErrorMessage from '../../components/common/ErrorMessage';
import PageHeader from '../../components/common/PageHeader';
import { clearListeningHistory, getListeningHistory } from '../../services/userLibraryService';
import { confirmAction, showSuccess } from '../../utils/alerts';

const formatPlayedAt = (value) => {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? 'Date unavailable' : new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(date);
};

export default function ListeningHistory() {
  const [history, setHistory] = useState({ items: [], page: 1, pageCount: 0, total: 0 });
  const [page, setPage] = useState(1);
  const [loadedPage, setLoadedPage] = useState(null);
  const [error, setError] = useState('');
  const [isClearing, setIsClearing] = useState(false);
  const requestIdRef = useRef(0);
  const isLoading = loadedPage !== page;

  useEffect(() => {
    let isCurrent = true;
    const requestId = requestIdRef.current + 1;
    requestIdRef.current = requestId;
    getListeningHistory({ page, limit: 20 })
      .then((result) => {
        if (isCurrent && requestIdRef.current === requestId) {
          setHistory(result);
          setError('');
          setLoadedPage(page);
        }
      })
      .catch((requestError) => {
        if (isCurrent && requestIdRef.current === requestId) {
          setError(requestError.response?.data?.error || 'Unable to load your listening history.');
          setLoadedPage(page);
        }
      });
    return () => { isCurrent = false; };
  }, [page]);

  const handleClearHistory = async () => {
    const confirmation = await confirmAction({
      title: 'Clear listening history?',
      text: 'This permanently removes your listening events. Your favourites will not be affected.',
      confirmText: 'Clear history',
      danger: true,
    });
    if (!confirmation.isConfirmed) return;

    setIsClearing(true);
    setError('');
    requestIdRef.current += 1;
    try {
      const result = await clearListeningHistory();
      setHistory({ items: [], page: 1, pageCount: 0, total: 0 });
      setPage(1);
      setLoadedPage(1);
      await showSuccess('Listening history cleared', `${result.cleared} ${result.cleared === 1 ? 'event was' : 'events were'} removed.`);
    } catch (requestError) {
      setError(requestError.response?.data?.error || 'Unable to clear your listening history.');
    } finally {
      setIsClearing(false);
    }
  };

  return (
    <main className="dashboard-page">
      <PageHeader
        title="Listening history"
        subtitle="Playback starts recorded for your account."
        action={history.total > 0 && (
          <Button variant="outline-light" size="sm" disabled={isLoading || isClearing} onClick={handleClearHistory}>
            <Trash2 size={15} /> {isClearing ? 'Clearing…' : 'Clear history'}
          </Button>
        )}
      />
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
