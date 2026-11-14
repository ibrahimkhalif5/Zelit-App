import LoadingSkeleton from './LoadingSkeleton';

export default function MusicLoadingState({ message = 'Fetching music for you…', cards = 8 }) {
  return (
    <section className="music-loading-state" role="status" aria-live="polite">
      <div className="music-loading-message">
        <span className="music-loading-spinner" aria-hidden="true" />
        <span>{message}</span>
      </div>
      {cards > 0 && <LoadingSkeleton count={cards} />}
    </section>
  );
}
