import React, { useState, useEffect } from 'react';
import { useAuth } from './AuthContext';
import { supabase } from './supabaseClient';
import { CRM_ROLE_OPTIONS } from './utils/roleAccess';

const Settings = ({ userProfile, setUserProfile }) => {
  const { isDirector, user: directorUser } = useAuth();
  const [targetConfig, setTargetConfig] = useState({ value: 10, unit: 'Cr' });
  const [newEmp, setNewEmp] = useState({
    name: '',
    email: '',
    password: '',
    role: 'Employee',
    domain: 'Sales',
    crmRole: 'Sales',
  });
  const [isAddingUser, setIsAddingUser] = useState(false);
  const [addUserError, setAddUserError] = useState(null);

  useEffect(() => {
    const saved = localStorage.getItem('crm_fiscal_target');
    if (saved) setTargetConfig(JSON.parse(saved));
  }, []);

  const restoreDirectorSession = async (directorSession) => {
    if (!directorSession?.access_token || !directorSession?.refresh_token) {
      return false;
    }

    const { error } = await supabase.auth.setSession({
      access_token: directorSession.access_token,
      refresh_token: directorSession.refresh_token,
    });

    return !error;
  };

  const handleAddUser = async () => {
    const name = newEmp.name.trim();
    const email = newEmp.email.trim().toLowerCase();
    const password = newEmp.password;
    const role = (newEmp.crmRole || 'Sales').trim();

    if (!name || !email || !role || !password) {
      alert('Please fill in name, email, role, and password.');
      return;
    }

    if (password.length < 6) {
      setAddUserError('Password must be at least 6 characters.');
      return;
    }

    setIsAddingUser(true);
    setAddUserError(null);

    // signUp switches the active session to the new user when email confirmation is off.
    const { data: { session: directorSession } } = await supabase.auth.getSession();

    try {
      const { data: authData, error: signUpError } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: { full_name: name, role },
        },
      });

      if (signUpError) {
        setAddUserError(`Failed to create auth account: ${signUpError.message}`);
        return;
      }

      const createdUser = authData?.user;
      if (!createdUser?.id) {
        await restoreDirectorSession(directorSession);
        setAddUserError('Sign up completed but no user was returned. Check Supabase Auth settings.');
        return;
      }

      // Brief wait for auth session / DB trigger propagation before restoring director session.
      await new Promise((resolve) => setTimeout(resolve, 500));

      const sessionRestored = await restoreDirectorSession(directorSession);
      if (!sessionRestored && directorUser?.email) {
        setAddUserError(
          `User ${email} was created, but your director session could not be restored. ` +
            `Please sign in again as ${directorUser.email}.`
        );
        return;
      }

      alert(`User ${name} registered successfully!`);
      setNewEmp({ name: '', email: '', password: '', role: 'Employee', domain: 'Sales', crmRole: 'Sales' });
    } catch (err) {
      await restoreDirectorSession(directorSession);
      setAddUserError(err instanceof Error ? err.message : 'Unexpected error while adding user.');
    } finally {
      setIsAddingUser(false);
    }
  };

  if (!isDirector) {
    return (
      <div className="p-8 text-red-600 font-bold">Access Denied: Director Privileges Required</div>
    );
  }

  return (
    <div className="w-full">
      <h1 className="text-2xl font-bold text-slate-800 mb-8">System Settings</h1>

      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-8 mb-6">
        <h2 className="text-lg font-bold text-slate-800 mb-6">Register New User</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-6 gap-4 mb-4">
          <input
            placeholder="Name"
            className="p-3 border border-slate-200 rounded-xl"
            value={newEmp.name}
            onChange={(e) => setNewEmp({ ...newEmp, name: e.target.value })}
          />
          <input
            placeholder="Email"
            className="p-3 border border-slate-200 rounded-xl"
            value={newEmp.email}
            onChange={(e) => setNewEmp({ ...newEmp, email: e.target.value })}
          />
          <select
            className="p-3 border border-slate-200 rounded-xl bg-white"
            value={newEmp.crmRole}
            onChange={(e) => setNewEmp({ ...newEmp, crmRole: e.target.value, domain: e.target.value })}
          >
            {CRM_ROLE_OPTIONS.map((role) => (
              <option key={role} value={role}>
                {role}
              </option>
            ))}
          </select>
          <input
            type="password"
            placeholder="Password"
            className="p-3 border border-slate-200 rounded-xl"
            value={newEmp.password}
            onChange={(e) => setNewEmp({ ...newEmp, password: e.target.value })}
          />
        </div>
        {addUserError && (
          <p className="text-sm text-red-600 mb-3">{addUserError}</p>
        )}
        <button
          onClick={handleAddUser}
          disabled={isAddingUser}
          className="bg-blue-600 text-white px-6 py-3 rounded-xl font-bold text-sm disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {isAddingUser ? 'Adding User...' : 'Add User'}
        </button>
      </div>
    </div>
  );
};

export default Settings;
