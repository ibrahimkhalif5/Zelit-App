import { ArrowLeft, ArrowRight, RefreshCw } from 'lucide-react';
import Button from '../../components/common/Button';
import { RANGE_OPTIONS } from './adminUtils';

export function DateRangeSelect({ value, onChange }) {
  return (
    <label className="admin-range-control">
      <span>Date range</span>
      <select className="form-select sonix-input" value={value} onChange={(event) => onChange(event.target.value)}>
        {RANGE_OPTIONS.map(([option, label]) => <option key={option} value={option}>{label}</option>)}
      </select>
    </label>
  );
}

export function AdminError({ message, onRetry }) {
  return (
    <div className="admin-error" role="alert">
      <p>{message}</p>
      {onRetry && <Button variant="outline-light" size="sm" onClick={onRetry}><RefreshCw size={15} /> Retry</Button>}
    </div>
  );
}

export function Pagination({ page, pageCount, onChange, total }) {
  if (pageCount <= 1) return <p className="admin-pagination-total">{total} records</p>;
  return (
    <div className="admin-pagination">
      <span>{total} records · Page {page} of {pageCount}</span>
      <div>
        <Button variant="outline-light" size="sm" disabled={page <= 1} onClick={() => onChange(page - 1)}><ArrowLeft size={15} /> Previous</Button>
        <Button variant="outline-light" size="sm" disabled={page >= pageCount} onClick={() => onChange(page + 1)}>Next <ArrowRight size={15} /></Button>
      </div>
    </div>
  );
}
