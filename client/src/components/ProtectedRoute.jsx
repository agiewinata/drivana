import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function ProtectedRoute({ roles, children }) {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="page-shell">
        <div className="skeleton h-4 w-28 mb-3" />
        <div className="skeleton h-8 w-56 mb-8" />
        <div className="skeleton h-48 w-full rounded-lg" />
      </div>
    );
  }
  if (!user) return <Navigate to="/login" />;
  if (roles && !roles.includes(user.role)) return <Navigate to="/" />;
  return children;
}
