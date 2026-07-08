import React, { createContext, useContext, useState, useEffect, useMemo } from 'react';
import { supabase } from './supabaseClient';
import {
  resolveCrmRole,
  getAllowedPages,
  canAccessPage as checkPageAccess,
  getEmployeeByEmail,
} from './utils/roleAccess';

const AuthContext = createContext(null);

function mapSupabaseUser(supabaseUser) {
  const email = supabaseUser.email;
  const matchedEmp = getEmployeeByEmail(email);
  const isDirector = email?.toLowerCase() === 'sales@dezytech.in';
  const role = isDirector ? 'Director' : (matchedEmp?.role === 'Director' ? 'Director' : 'Staff');
  const name = matchedEmp?.name || supabaseUser.user_metadata?.full_name || email?.split('@')[0] || 'User';
  const empId = matchedEmp?.id || supabaseUser.id;

  return {
    id: empId,
    email,
    name,
    role,
  };
}

function persistSession(userData, accessToken) {
  localStorage.setItem('current_user', JSON.stringify(userData));
  sessionStorage.setItem('jwt_token', accessToken);
}

function clearPersistedSession() {
  localStorage.removeItem('current_user');
  sessionStorage.removeItem('jwt_token');
  localStorage.removeItem('jwt_token');
}

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(null);
  const [impersonatedEmployee, setImpersonatedEmployee] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    async function initSession() {
      const { data: { session }, error } = await supabase.auth.getSession();

      if (cancelled) return;

      if (error) {
        console.error('Session restoration failed:', error);
        clearPersistedSession();
        setUser(null);
        setToken(null);
        setLoading(false);
        return;
      }

      if (session?.user) {
        const userData = mapSupabaseUser(session.user);
        setUser(userData);
        setToken(session.access_token);
        persistSession(userData, session.access_token);
      }

      setLoading(false);
    }

    initSession();

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session?.user) {
        const userData = mapSupabaseUser(session.user);
        setUser(userData);
        setToken(session.access_token);
        persistSession(userData, session.access_token);
      } else {
        setUser(null);
        setToken(null);
        setImpersonatedEmployee(null);
        clearPersistedSession();
      }
      setLoading(false);
    });

    return () => {
      cancelled = true;
      subscription.unsubscribe();
    };
  }, []);

  const login = async (email, password) => {
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });

    if (error) {
      throw error;
    }

    const userData = mapSupabaseUser(data.user);
    setUser(userData);
    setToken(data.session.access_token);
    setImpersonatedEmployee(null);
    persistSession(userData, data.session.access_token);

    return userData;
  };

  const logout = async () => {
    await supabase.auth.signOut();
    clearPersistedSession();
    setUser(null);
    setToken(null);
    setImpersonatedEmployee(null);
  };

  const startImpersonation = (employee) => {
    if (user?.role !== 'Director') {
      console.error('Access Denied: Only Directors can use Global Control Mode.');
      return;
    }
    setImpersonatedEmployee(employee);
  };

  const stopImpersonation = () => {
    setImpersonatedEmployee(null);
  };

  const userRole = useMemo(() => {
    if (impersonatedEmployee) {
      return resolveCrmRole(impersonatedEmployee);
    }
    if (user?.role === 'Director') {
      return 'Director';
    }
    const record = getEmployeeByEmail(user?.email);
    return resolveCrmRole(record || { email: user?.email, role: user?.role });
  }, [user, impersonatedEmployee]);

  const allowedPages = useMemo(() => getAllowedPages(userRole), [userRole]);

  const canAccessPage = (pageName) => checkPageAccess(userRole, pageName);

  const securityFilter = (leads) => {
    if (!user) return [];

    if (!token) {
      console.warn('Security Alert: Data request initiated without valid JWT.');
      return [];
    }

    const currentViewContext = impersonatedEmployee || user;

    if (user.role === 'Director' && !impersonatedEmployee) {
      return leads;
    }

    return leads.filter((lead) => {
      const creatorEmail = (lead.createdBy || '').toLowerCase();
      const userEmail = currentViewContext.email.toLowerCase();
      const assignedName = (lead.assignedTo || '').toLowerCase();
      const currentUserName = currentViewContext.name.toLowerCase();

      return creatorEmail === userEmail || assignedName === currentUserName;
    });
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        impersonatedEmployee,
        login,
        logout,
        startImpersonation,
        stopImpersonation,
        securityFilter,
        isDirector: user?.role === 'Director',
        activeUserContext: impersonatedEmployee || user,
        isImpersonating: !!impersonatedEmployee,
        userRole,
        allowedPages,
        canAccessPage,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
