import { useAuth } from './auth/AuthContext';
import { EmployeesPage } from './pages/EmployeesPage';
import { LoginPage } from './pages/LoginPage';

export default function App() {
  const { user, loading } = useAuth();
  if (loading) {
    return <div className="app-loading"><div className="loading-mark">A</div><span>Loading Academic ERP…</span></div>;
  }
  return user ? <EmployeesPage /> : <LoginPage />;
}
