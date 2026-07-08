import React from 'react';
import * as XLSX from 'xlsx';

const LeadUpload = ({ onUpload }) => {
  const handleFileUpload = (e) => {
    const file = e.target.files[0];
    const reader = new FileReader();
    reader.onload = (event) => {
      const data = new Uint8Array(event.target.result);
      const workbook = XLSX.read(data, { type: 'array' });
      const sheetName = workbook.SheetNames[0];
      const worksheet = workbook.Sheets[sheetName];
      const json = XLSX.utils.sheet_to_json(worksheet);
      onUpload(json);
    };
    reader.readAsArrayBuffer(file);
  };

  return (
    <div className="p-4 border-2 border-dashed border-slate-300 rounded-xl mb-6">
      <label className="block text-sm font-bold text-slate-700 mb-2">Upload Excel Lead Sheet</label>
      <input type="file" onChange={handleFileUpload} accept=".xlsx, .xls" className="block w-full text-sm text-slate-500 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100" />
    </div>
  );
};

export default LeadUpload;