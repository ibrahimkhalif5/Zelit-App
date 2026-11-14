import { useEffect, useState } from 'react';
import DataTable from '../../components/common/DataTable';
import PageHeader from '../../components/common/PageHeader';
import { getAdminActivity } from '../../services/adminService';
import { AdminError, Pagination } from './AdminShared';
import { formatDate } from './adminUtils';

export default function AdminActivity() {
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let current = true;
    getAdminActivity({ page, limit: 25 })
      .then((result) => { if (current) { setData(result); setError(''); } })
      .catch((requestError) => { if (current) setError(requestError.response?.data?.error || 'Could not load audit events.'); });
    return () => { current = false; };
  }, [page, retry]);
  if (error && !data) return <AdminError message={error} onRetry={() => setRetry((value) => value + 1)} />;
  return (
    <div className="admin-page">
      <PageHeader title="Admin activity log" subtitle="Recorded account-management actions. Access is restricted to administrators." />
      {error && <AdminError message={error} onRetry={() => setRetry((value) => value + 1)} />}
      {!data ? <div className="admin-loading" role="status">Loading audit log…</div> : <section className="admin-panel">
        <DataTable className="admin-table" caption="Administrative account-management activity" rows={data.items} columns={[
          { key: 'date', header: 'When', render: (row) => formatDate(row.createdAt) },
          { key: 'administrator', header: 'Administrator', render: (row) => row.adminUserId?.username || row.adminUsername },
          { key: 'action', header: 'Action', render: (row) => row.action.replaceAll('_', ' ') },
          { key: 'affected', header: 'Affected account', render: (row) => row.affectedUsername },
          { key: 'details', header: 'Details', render: (row) => row.metadata?.role || '—' },
        ]} emptyMessage="No administrative activity has been recorded." />
      </section>}
      {data && <Pagination page={data.page} pageCount={data.pageCount} total={data.total} onChange={setPage} />}
    </div>
  );
}
