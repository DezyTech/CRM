import React from 'react';
import { getCompanyProfile } from '../utils/companyProfile';

const CompanyLetterhead = ({ compact = false }) => {
  const profile = getCompanyProfile();

  return (
    <div className={`flex flex-col items-start ${compact ? 'gap-1' : 'gap-2'}`}>
      <img
        src={profile.logo}
        alt={profile.name}
        className={`object-contain ${compact ? 'max-w-[160px]' : 'max-w-[220px]'} w-full h-auto`}
        style={{ imageRendering: 'auto' }}
      />
      <div className={`text-slate-500 leading-relaxed ${compact ? 'text-[9px]' : 'text-[10px]'}`}>
        {profile.addressLines.map((line) => (
          <p key={line} className="m-0">{line}</p>
        ))}
        <p className="mt-1 m-0">
          <span className="font-semibold text-slate-600">GSTIN:</span> {profile.gstin}
          {' · '}
          <span className="font-semibold text-slate-600">PAN:</span> {profile.pan}
        </p>
        <p className="m-0">{profile.email} | {profile.website}</p>
      </div>
    </div>
  );
};

export default CompanyLetterhead;
