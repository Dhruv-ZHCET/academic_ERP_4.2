import { useCallback, useEffect, useMemo, useState } from 'react';
import { ApiError, photoUrl, request } from '../api/client';
import type { Department, Employee, PageResult } from '../api/types';
import { useAuth } from '../auth/AuthContext';
import { BrandMark } from '../components/BrandMark';
import { EmployeeFormModal } from '../components/EmployeeFormModal';

const PAGE_SIZE = 10;

export function EmployeesPage() {
  const { user, logout } = useAuth();
  const isAdmin = user?.role === 'ADMIN';
  const [employees, setEmployees] = useState<PageResult<Employee> | null>(null);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('all');
  const [page, setPage] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);
  const [modalEmployee, setModalEmployee] = useState<Employee | null | undefined>(undefined);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [actionMessage, setActionMessage] = useState('');

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(0);
    }, 300);
    return () => window.clearTimeout(timeout);
  }, [searchInput]);

  useEffect(() => {
    request<Department[]>('/api/departments')
      .then(setDepartments)
      .catch((error) => setLoadError(error instanceof Error ? error.message : 'Could not load departments.'));
  }, [refreshKey]);

  const loadEmployees = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    const params = new URLSearchParams({ page: String(page), size: String(PAGE_SIZE), sortBy: 'employeeId', direction: 'asc' });
    if (search) params.set('search', search);
    if (departmentFilter !== 'all') params.set('departmentId', departmentFilter);
    try {
      const result = await request<PageResult<Employee>>(`/api/employees?${params.toString()}`);
      setEmployees(result);
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : 'Could not load employees.');
    } finally {
      setLoading(false);
    }
  }, [page, search, departmentFilter]);

  useEffect(() => { void loadEmployees(); }, [loadEmployees, refreshKey]);

  const stats = useMemo(() => {
    const total = departments.reduce((sum, department) => sum + department.employeeCount, 0);
    const capacity = departments.reduce((sum, department) => sum + department.capacity, 0);
    return { total, capacity, available: Math.max(0, capacity - total), full: departments.filter((d) => d.availableSlots === 0).length };
  }, [departments]);

  function refresh() {
    setModalEmployee(undefined);
    setActionMessage('Employee record saved successfully.');
    setRefreshKey((key) => key + 1);
  }

  async function deleteEmployee(employee: Employee) {
    const accepted = window.confirm(`Delete ${employee.fullName} (${employee.employeeId})? This action cannot be undone.`);
    if (!accepted) return;
    setDeletingId(employee.employeeId);
    setActionMessage('');
    try {
      await request<void>(`/api/employees/${encodeURIComponent(employee.employeeId)}`, { method: 'DELETE' });
      setActionMessage(`${employee.fullName} was deleted.`);
      if (employees && employees.content.length === 1 && page > 0) setPage((current) => current - 1);
      else setRefreshKey((key) => key + 1);
    } catch (error) {
      setLoadError(error instanceof ApiError ? error.message : 'Could not delete employee.');
    } finally {
      setDeletingId(null);
    }
  }

  const displayedEmployees = employees?.content || [];

  return (
    <div className="app-shell">
      <header className="topbar">
        <BrandMark />
        <div className="topbar-right">
          <div className="user-identity">
            <div className="user-avatar">{user?.fullName?.slice(0, 1).toUpperCase() || 'U'}</div>
            <div className="user-meta"><strong>{user?.fullName}</strong><span>{user?.email}</span></div>
          </div>
          <span className={`role-pill ${isAdmin ? 'role-admin' : 'role-user'}`}>{isAdmin ? 'ADMIN' : 'NORMAL USER'}</span>
          <button className="button button-quiet" onClick={logout}>Sign out <span aria-hidden="true">↗</span></button>
        </div>
      </header>

      <main className="dashboard-main">
        <div className="breadcrumb"><span>Academic ERP</span><b>/</b><span>Human Resources</span><b>/</b><strong>Employee Management</strong></div>
        <section className="page-heading">
          <div>
            <span className="eyebrow">HUMAN RESOURCES · USE CASE 4.2</span>
            <h1>Employee management</h1>
            <p>Maintain employee profiles and keep department capacity in check.</p>
          </div>
          {isAdmin && <button className="button button-primary add-button" onClick={() => setModalEmployee(null)}>
            <span className="plus-sign">+</span> Add employee
          </button>}
        </section>

        <section className="stats-grid" aria-label="Workforce overview">
          <article className="stat-card"><div className="stat-icon stat-blue">◫</div><div><span>Total employees</span><strong>{stats.total}</strong><small>Across all departments</small></div></article>
          <article className="stat-card"><div className="stat-icon stat-violet">⌂</div><div><span>Department capacity</span><strong>{stats.capacity}</strong><small>Maximum employee positions</small></div></article>
          <article className="stat-card"><div className="stat-icon stat-green">＋</div><div><span>Available positions</span><strong>{stats.available}</strong><small>Remaining capacity</small></div></article>
          <article className="stat-card"><div className="stat-icon stat-amber">!</div><div><span>Full departments</span><strong>{stats.full}</strong><small>At maximum capacity</small></div></article>
        </section>

        <section className="content-card">
          <div className="list-heading">
            <div><h2>Employee directory</h2><p>Search and review employee records across the university.</p></div>
            <span className="record-count">{employees?.totalElements ?? '—'} records</span>
          </div>
          <div className="toolbar">
            <div className="search-field"><span aria-hidden="true">⌕</span><input aria-label="Search employees" value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)} placeholder="Search by name, ID, email or title…" />
              {searchInput && <button type="button" aria-label="Clear search" onClick={() => setSearchInput('')}>×</button>}
            </div>
            <label className="department-filter"><span>Department</span><select value={departmentFilter} onChange={(event) => { setDepartmentFilter(event.target.value); setPage(0); }}>
              <option value="all">All departments</option>
              {departments.map((department) => <option key={department.id} value={department.id}>{department.name}</option>)}
            </select></label>
          </div>

          {actionMessage && <div className="success-banner"><span>✓</span>{actionMessage}<button onClick={() => setActionMessage('')} aria-label="Dismiss">×</button></div>}
          {loadError && <div className="form-alert page-alert" role="alert">{loadError}<button onClick={() => setRefreshKey((key) => key + 1)}>Retry</button></div>}

          <div className="table-wrap">
            <table className="employee-table">
              <thead><tr><th>EMPLOYEE</th><th>EMPLOYEE ID</th><th>JOB TITLE</th><th>DEPARTMENT</th><th>EMAIL</th>{isAdmin && <th className="actions-header">ACTIONS</th>}</tr></thead>
              <tbody>
                {loading && <tr><td colSpan={isAdmin ? 6 : 5}><div className="table-state"><span className="spinner" /> Loading employee records…</div></td></tr>}
                {!loading && displayedEmployees.map((employee) => {
                  const image = photoUrl(employee.photographPath);
                  return <tr key={employee.employeeId}>
                    <td><div className="employee-cell"><div className="employee-photo">{image ? <img src={image} alt={`${employee.fullName}`} /> : <span>{employee.firstName[0]}{employee.lastName[0]}</span>}</div><div><strong>{employee.fullName}</strong><small>{employee.email}</small></div></div></td>
                    <td><code className="employee-code">{employee.employeeId}</code></td>
                    <td><span className="job-title">{employee.title}</span></td>
                    <td><span className="department-chip">{employee.departmentName}</span></td>
                    <td><span className="email-cell">{employee.email}</span></td>
                    {isAdmin && <td><div className="row-actions">
                      <button className="icon-button edit-icon" title="Edit employee" aria-label={`Edit ${employee.fullName}`} onClick={() => setModalEmployee(employee)}>✎</button>
                      <button className="icon-button delete-icon" title="Delete employee" aria-label={`Delete ${employee.fullName}`} disabled={deletingId === employee.employeeId} onClick={() => void deleteEmployee(employee)}>⌫</button>
                    </div></td>}
                  </tr>;
                })}
                {!loading && displayedEmployees.length === 0 && <tr><td colSpan={isAdmin ? 6 : 5}><div className="empty-state"><div className="empty-icon">⌕</div><strong>No employees found</strong><span>{search || departmentFilter !== 'all' ? 'Try changing your search or department filter.' : 'There are no employee records yet.'}</span>{isAdmin && !search && departmentFilter === 'all' && <button className="button button-secondary" onClick={() => setModalEmployee(null)}>Add the first employee</button>}</div></td></tr>}
              </tbody>
            </table>
          </div>
          <div className="table-footer">
            <span>{employees ? `Showing ${employees.totalElements === 0 ? 0 : page * PAGE_SIZE + 1}–${Math.min((page + 1) * PAGE_SIZE, employees.totalElements)} of ${employees.totalElements}` : 'Loading records'}</span>
            <div className="pagination"><button className="button button-secondary pagination-button" disabled={!employees || employees.first || loading} onClick={() => setPage((current) => Math.max(0, current - 1))}>← Previous</button><span>Page {employees ? employees.number + 1 : 1} of {Math.max(1, employees?.totalPages || 1)}</span><button className="button button-secondary pagination-button" disabled={!employees || employees.last || loading} onClick={() => setPage((current) => current + 1)}>Next →</button></div>
          </div>
        </section>

        <footer className="page-footer"><span>Academic ERP · Employee CRUD</span><span>Signed in as <strong>{isAdmin ? 'Administrator' : 'Normal User'}</strong></span></footer>
      </main>

      {modalEmployee !== undefined && <EmployeeFormModal employee={modalEmployee} departments={departments}
        onClose={() => setModalEmployee(undefined)} onSaved={refresh} />}
    </div>
  );
}
