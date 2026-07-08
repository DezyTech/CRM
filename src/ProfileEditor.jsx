import React, { useState } from 'react';

const ProfileEditor = ({ currentProfile, onSave, onClose }) => {
  const [profile, setProfile] = useState(currentProfile || { name: '', userId: '', phone: '', photo: '' });

  const handleFileChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setProfile({ ...profile, photo: reader.result });
      };
      reader.readAsDataURL(file);
    }
  };

  const handleRemovePhoto = () => {
    setProfile({ ...profile, photo: '' });
  };

  const handleLogout = () => {
    localStorage.removeItem('current_user');
    window.location.href = '/login';
  };

  return (
    <div className="p-8 bg-white rounded-2xl border border-slate-200 shadow-sm max-w-md">
      <h2 className="font-bold text-lg text-slate-800 mb-6">Edit Profile</h2>
      
      <div className="mb-6 flex items-center gap-4">
        <div className="h-16 w-16 rounded-full bg-slate-100 border border-slate-200 flex items-center justify-center overflow-hidden">
          {profile.photo ? (
            <img src={profile.photo} alt="Profile" className="w-full h-full object-cover" />
          ) : (
            <span className="text-xs font-bold text-slate-400">NO IMG</span>
          )}
        </div>
        <div className="flex flex-col gap-2">
          <label className="text-xs font-bold text-blue-600 cursor-pointer hover:underline">
            Change Photo
            <input type="file" onChange={handleFileChange} className="hidden" />
          </label>
          {profile.photo && (
            <button 
              onClick={handleRemovePhoto} 
              className="text-xs font-bold text-red-500 hover:underline"
            >
              Remove Photo
            </button>
          )}
        </div>
      </div>

      <div className="space-y-4">
        <input 
          placeholder="Full Name" 
          value={profile.name}
          className="block w-full border border-slate-200 p-3 rounded-xl text-sm" 
          onChange={(e) => setProfile({...profile, name: e.target.value})} 
        />
        <input 
          placeholder="Unique User ID" 
          value={profile.userId}
          className="block w-full border border-slate-200 p-3 rounded-xl text-sm" 
          onChange={(e) => setProfile({...profile, userId: e.target.value})} 
        />
        <input 
          placeholder="Phone Number" 
          value={profile.phone}
          className="block w-full border border-slate-200 p-3 rounded-xl text-sm" 
          onChange={(e) => setProfile({...profile, phone: e.target.value})} 
        />
      </div>

      <button 
        onClick={() => onSave(profile)} 
        className="mt-6 w-full bg-blue-600 text-white py-3 rounded-xl font-bold hover:bg-blue-700 transition-all"
      >
        Save Profile
      </button>

      <button 
        onClick={handleLogout}
        className="mt-3 w-full bg-red-50 text-red-600 py-3 rounded-xl font-bold text-sm hover:bg-red-100 transition-all"
      >
        Logout
      </button>
    </div>
  );
};

export default ProfileEditor;