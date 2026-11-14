export default function LoadingSkeleton({ count = 8 }) {
  return (
    <div className="row row-cols-2 row-cols-sm-3 row-cols-lg-4 row-cols-xxl-5 g-3 g-xl-4" aria-hidden="true">
      {Array.from({ length: count }, (_, index) => (
        <div className="col" key={index}>
          <div className="skeleton-card">
            <div className="skeleton-block skeleton-artwork" />
            <div className="skeleton-block skeleton-title" />
            <div className="skeleton-block skeleton-copy" />
            <div className="skeleton-block skeleton-action" />
          </div>
        </div>
      ))}
    </div>
  );
}
