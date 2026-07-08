import React, { useState, useEffect } from 'react';

const Notifications = () => {
  const [notes, setNotes] = useState([]);

  useEffect(() => {
    const savedNotes = JSON.parse(localStorage.getItem('crm_notifications') || '[]');
    setNotes(savedNotes);
  }, []);

  return (
    <div className="absolute right-0 top-12 w-80 bg-white border border-slate-200 rounded-2xl shadow-xl p-4 z-50">
      <h3 className="font-bold text-slate-800 mb-4">Notifications</h3>
      <div className="space-y-3">
        {notes.length === 0 ? (
          <p className="text-xs text-slate-400 text-center">No new updates.</p>
        ) : (
          notes.map((note, index) => (
            <div key={index} className="text-sm text-slate-600 border-b pb-2">
              {note.message}
              <span className="block text-[10px] text-slate-400 mt-1">{note.timestamp}</span>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

export default Notifications;