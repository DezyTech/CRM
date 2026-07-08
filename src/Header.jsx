import React, { useState } from 'react';
import Notifications from './Notifications';
import ProfileEditor from './ProfileEditor';
import { useAuth } from './AuthContext';
import { logActivity } from './App';
import { LogOut } from 'lucide-react';

const Header = ({ userProfile, setUserProfile, onNavigate }) => {
  const { logout, activeUserContext, isImpersonating, userRole } = useAuth();
  const [showNotes, setShowNotes] = useState(false);
  const [showModal, setShowModal] = useState(false);

  const getInitials = (name) => {
    if (!name) return "??";
    return name.split(' ').map(n => n[0]).join('').toUpperCase();
  };

  return (
    <header className="h-16 bg-white border-b border-slate-200 flex items-center justify-between px-8 sticky top-0 z-30">
      <div className="flex items-center gap-4">
        <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full bg-slate-100 text-slate-600">
          {isImpersonating ? `Viewing as ${userRole}` : userRole}
        </span>
        <input 
          type="text" 
          placeholder="Search global records..." 
          className="bg-slate-50 border border-slate-200 rounded-lg px-4 py-2 text-sm w-64 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
        />
      </div>
      
      <div className="flex items-center gap-6 relative">
        <button 
          onClick={() => setShowNotes(!showNotes)} 
          className="text-sm font-semibold text-slate-500 hover:text-blue-600 transition-colors"
        >
          Notifications
        </button>
        
        {showNotes && <Notifications />}

        <div 
          onClick={() => setShowModal(true)}
          className="cursor-pointer h-8 w-8 rounded-full bg-blue-600 flex items-center justify-center text-white font-bold text-xs shadow-sm overflow-hidden hover:ring-2 hover:ring-blue-300 transition-all"
        >
          {activeUserContext?.photo ? (
            <img src={activeUserContext.photo} alt="Profile" className="w-full h-full object-cover" />
          ) : (
            getInitials(activeUserContext?.name || "User")
          )}
        </div>

        <button 
          onClick={async () => {
            logActivity("User logged out", activeUserContext.name);
            await logout();
            window.history.replaceState(null, '', '/login');
          }}
          className="px-3 py-2 bg-slate-100 text-slate-600 rounded-xl font-bold text-xs hover:bg-slate-200 transition-all flex items-center gap-2"
        >
          <LogOut size={14} />
          Sign Out
        </button>

      </div>

      {showModal && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="relative">
            <button 
              onClick={() => setShowModal(false)}
              className="absolute -top-4 -right-4 bg-white rounded-full p-1 shadow-md text-slate-500 hover:text-red-500"
            >✕</button>
            <ProfileEditor 
              currentProfile={userProfile} // Still uses userProfile for editing actual profile
              onSave={(updated) => {
                setUserProfile(updated);
                localStorage.setItem("user_profile", JSON.stringify(updated));
                setShowModal(false);
              }} 
            />
          </div>
        </div>
      )}
    </header>
  );
};

export default Header;