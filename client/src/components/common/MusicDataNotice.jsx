import { Radio } from 'lucide-react';

export default function MusicDataNotice({ source, refreshing = false }) {
  if (refreshing) {
    return <div className="music-refresh-notice" role="status"><span className="music-loading-spinner" aria-hidden="true" /> Fetching music for you… Previous results remain available.</div>;
  }
  if (source === 'stale-cache') {
    return <div className="music-cache-notice" role="status"><Radio size={15} /> Showing recently saved music while the provider recovers.</div>;
  }
  if (source === 'cache') {
    return <div className="music-cache-notice" role="status"><Radio size={15} /> Showing recently cached music.</div>;
  }
  return null;
}
