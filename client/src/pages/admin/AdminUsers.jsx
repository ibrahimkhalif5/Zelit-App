import { useCallback, useEffect, useState } from 'react';
import { Eye, Search, ShieldCheck, Trash2, UserCheck, UserX } from 'lucide-react';
import { Link } from 'react-router-dom';
import DataTable from '../../components/common/DataTable';
import PageHeader from '../../components/common/PageHeader';
import Button from '../../components/common/Button';
import { useAuth } from '../../hooks/useAuth';
import { deleteAdminUser, getAdminUsers, updateAdminUserStatus } from '../../services/adminService';
import { confirmAction, showError, showSuccess } from '../../utils/alerts';
import { AdminError, Pagination } from './AdminShared';
import { formatDate, formatNumber } from './adminUtils';

export default function AdminUsers() {
  const { user: currentAdmin } = useAuth();
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('ALL');
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);

  const load = useCallback(async () => {
    setIsLoading(true);
    setError('');
    try { setData(await getAdminUsers({ search, status, page, limit: 20 })); }
    catch (requestError) { setError(requestError.response?.data?.error || 'Could not load users.'); }
    finally { setIsLoading(false); }
  }, [page, search, status]);

  useEffect(() => {
    const timer = window.setTimeout(load, 250);
    return () => window.clearTimeout(timer);
  }, [load, retry]);

  const changeStatus = async (target) => {
    const nextStatus = target.status === 'SUSPENDED' ? 'ACTIVE' : 'SUSPENDED';
    const result = await confirmAction({
      title: nextStatus === 'SUSPENDED' ? 'Suspend this account?' : 'Reactivate this account?',
      text: `${target.username} will ${nextStatus === 'SUSPENDED' ? 'lose access to protected account services' : 'regain access to the account'}.`,
      confirmText: nextStatus === 'SUSPENDED' ? 'Suspend account' : 'Reactivate account',
      danger: nextStatus === 'SUSPENDED',
    });
    if (!result.isConfirmed) return;
    try {
      await updateAdminUserStatus(target.id || target._id, nextStatus);
      await showSuccess(nextStatus === 'SUSPENDED' ? 'Account suspended' : 'Account reactivated', target.username);
      await load();
    } catch (requestError) {
      await showError('Could not update account', requestError.response?.data?.error || 'Try again.');
    }
  };

  const removeUser = async (target) => {
    const result = await confirmAction({
      title: 'Delete this account permanently?',
      text: `This removes ${target.username}'s account, playlists, favourites and listening history. The admin audit record will remain.`,
      confirmText: 'Delete account',
      danger: true,
    });
    if (!result.isConfirmed) return;
    try {
      await deleteAdminUser(target.id || target._id);
      await showSuccess('Account deleted', `${target.username}'s account and private library data were removed.`);
      if (data?.items.length === 1 && page > 1) setPage(page - 1);
      else await load();
    } catch (requestError) {
      await showError('Could not delete account', requestError.response?.data?.error || 'Try again.');
    }
  };

  const rows = data?.items || [];
  const columns = [
    { key: 'username', header: 'Account', render: (row) => <span className="admin-user-cell">{row.username}{row.role === 'ADMIN' && <small><ShieldCheck size={12} /> Administrator</small>}<small>{row.email}</small></span> },
    { key: 'status', header: 'Status', render: (row) => <span className={`admin-status-pill ${row.status === 'SUSPENDED' ? 'is-suspended' : 'is-active'}`}>{row.status || 'ACTIVE'}</span> },
    { key: 'createdAt', header: 'Joined', render: (row) => formatDate(row.createdAt) },
    { key: 'playlists', header: 'Playlists', render: (row) => formatNumber(row.playlistCount) },
    { key: 'favourites', header: 'Favourites', render: (row) => formatNumber(row.favouriteCount) },
    { key: 'events', header: 'Listening events', render: (row) => formatNumber(row.listeningEvents) },
    { key: 'actions', header: 'Actions', render: (row) => {
      const isSelf = String(currentAdmin?._id) === String(row.id);
      return <div className="admin-row-actions">
        <Link className="admin-icon-link" to={`/admin/users/${row.id}`} aria-label={`View ${row.username}`}><Eye size={16} /></Link>
        <Button variant="outline-light" size="sm" disabled={isSelf} onClick={() => changeStatus(row)} aria-label={`${row.status === 'SUSPENDED' ? 'Reactivate' : 'Suspend'} ${row.username}`}>
          {row.status === 'SUSPENDED' ? <UserCheck size={15} /> : <UserX size={15} />}
        </Button>
        <Button variant="outline-light" size="sm" className="admin-danger-button" disabled={isSelf} onClick={() => removeUser(row)} aria-label={`Delete ${row.username}`}><Trash2 size={15} /></Button>
      </div>;
    } },
  ];

  return (
    <div className="admin-page">
      <PageHeader title="User management" subtitle="Search accounts, inspect platform activity, and manage account access." />
      <div className="admin-user-filters">
        <label className="admin-search-field"><Search size={17} /><input className="form-control sonix-input" type="search" placeholder="Search username or email" value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} /></label>
        <label className="admin-range-control"><span>Account status</span><select className="form-select sonix-input" value={status} onChange={(event) => { setStatus(event.target.value); setPage(1); }}><option value="ALL">All accounts</option><option value="ACTIVE">Active</option><option value="SUSPENDED">Suspended</option></select></label>
      </div>
      {error && <AdminError message={error} onRetry={() => setRetry((value) => value + 1)} />}
      <section className="admin-panel">
        {isLoading ? <div className="admin-loading" role="status">Loading accounts…</div> : <DataTable className="admin-table" caption="Registered user accounts" rows={rows} columns={columns} emptyMessage="No users match the current search and filters." />}
      </section>
      {data && <Pagination page={data.page} pageCount={data.pageCount} total={data.total} onChange={setPage} />}
      <p className="admin-data-definition">Account deletion permanently removes the user and their private playlists, favourites and listening history. Audit records are retained.</p>
    </div>
  );
}
