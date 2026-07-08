import React, { useState } from 'react';
import companyLogo from './assets/logo.png';
import { useAuth } from './AuthContext';
import { logActivity } from './App';
import { DEMO_ACCOUNTS } from './utils/roleAccess';

const Login = () => {
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleLogin = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);

    try {
      const userData = await login(email, password);
      if (userData) {
        logActivity(`User session started (${userData.role})`, userData.email);
      }
    } catch (err) {
      console.error('Login failed:', err);
      setError(err.message || 'Login failed. Please check your credentials.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen w-full bg-[#f1f5f9] flex flex-col items-center justify-center antialiased relative overflow-hidden select-none">
      <div className="absolute top-6 left-6 z-30 pointer-events-none">
        <img src={companyLogo} alt="Dezy Tech" className="w-[320px] h-auto max-h-20 object-contain" />
      </div>

      <div className="w-full max-w-md px-8 flex flex-col z-10">
        <div className="w-full bg-white/90 backdrop-blur-xl border border-slate-200/80 rounded-2xl p-8 shadow-[0_10px_40px_rgba(15,23,42,0.05)] text-center">
          <h1 className="text-2xl font-black text-slate-800 tracking-tight uppercase mb-0.5">DEZY TECH</h1>
          <p className="text-[10px] font-bold text-blue-600 uppercase tracking-[0.3em] mb-8">Enterprise Suite</p>

          <form className="space-y-5" onSubmit={handleLogin}>
            <div className="text-left">
              <label className="block text-[10px] font-bold uppercase tracking-widest text-slate-500 mb-2">
                Corporate ID
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@dezytech.in"
                className="w-full px-4 py-3 border border-slate-200 rounded-xl bg-slate-50 text-sm font-medium"
              />
            </div>
            <div className="text-left">
              <label className="block text-[10px] font-bold uppercase tracking-widest text-slate-500 mb-2">
                Access Token
              </label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full px-4 py-3 border border-slate-200 rounded-xl bg-slate-50 text-sm font-medium"
              />
            </div>
            {error && (
              <p className="text-sm text-red-600 text-left">{error}</p>
            )}
            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3.5 mt-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white font-bold text-sm rounded-xl transition-all"
            >
              {submitting ? 'Signing in...' : 'Login'}
            </button>
          </form>

          <div className="mt-6 pt-5 border-t border-slate-100 text-left">
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-3">Demo Accounts</p>
            <div className="space-y-2">
              {DEMO_ACCOUNTS.map((acct) => (
                <button
                  key={acct.email}
                  type="button"
                  onClick={() => {
                    setEmail(acct.email);
                    setPassword('demo');
                  }}
                  className="w-full text-left px-3 py-2 rounded-lg bg-slate-50 hover:bg-blue-50 border border-slate-100 transition text-xs"
                >
                  <span className="font-bold text-slate-700">{acct.email}</span>
                  <span className="text-slate-400"> — </span>
                  <span className="font-semibold text-blue-600">{acct.role}</span>
                  <span className="block text-[10px] text-slate-400 mt-0.5">{acct.hint}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Login;
