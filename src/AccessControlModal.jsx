import React, { useState } from 'react';
import { CRM_ROLE_OPTIONS, getDefaultAllowedFeatures } from './utils/roleAccess';

const AccessControlModal = ({ employee, onClose, onSave }) => {
  const [crmRole, setCrmRole] = useState(employee.crmRole || 'Sales');

  const handleSave = () => {
    onSave(employee.id, {
      crmRole,
      allowedFeatures: getDefaultAllowedFeatures(crmRole),
      domain: crmRole,
    });
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div className="bg-white p-8 rounded-2xl shadow-xl w-96">
        <h2 className="font-bold text-lg mb-2">Manage Access: {employee.name}</h2>
        <p className="text-xs text-slate-400 mb-6">{employee.email}</p>

        <label className="block text-xs font-bold text-slate-500 uppercase tracking-widest mb-2">
          CRM Role
        </label>
        <select
          value={crmRole}
          onChange={(e) => setCrmRole(e.target.value)}
          className="w-full p-3 border border-slate-200 rounded-xl bg-white font-semibold text-slate-700 mb-4"
        >
          {CRM_ROLE_OPTIONS.map((role) => (
            <option key={role} value={role}>
              {role}
            </option>
          ))}
        </select>

        <p className="text-[10px] text-slate-400 mb-6">
          Pages: {getDefaultAllowedFeatures(crmRole).join(', ')}
        </p>

        <div className="flex gap-3">
          <button onClick={handleSave} className="flex-1 bg-blue-600 text-white py-2 rounded-xl font-bold">
            Save
          </button>
          <button onClick={onClose} className="flex-1 bg-slate-100 py-2 rounded-xl font-bold">
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
};

export default AccessControlModal;
