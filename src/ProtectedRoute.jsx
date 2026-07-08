import React from 'react';
import { useAuth } from './AuthContext';

function AuthLoading() {
  return (
    <div className="min-h-screen w-full bg-slate-50 flex items-center justify-center">
      <p className="text-sm font-medium text-slate-500">Checking session...</p>
    </div>
  );
}

const ProtectedRoute = ({ children }) => {
  const { user, loading } = useAuth();

  if (loading) {
    return <AuthLoading />;
  }

  if (!user) {
    return null;
  }

  return children;
};

export { AuthLoading };
export default ProtectedRoute;
