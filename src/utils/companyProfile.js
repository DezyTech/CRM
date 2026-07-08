import { companyConfig } from '../config/companyConfig';

const STORAGE_KEY = 'crm_company_profile';

export function getCompanyProfile() {
  const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
  return {
    ...companyConfig,
    addressLines: saved?.addressLines?.length ? saved.addressLines : companyConfig.addressLines,
    gstin: saved?.gstin || companyConfig.gstin,
    pan: saved?.pan || companyConfig.pan,
    logo: companyConfig.logo,
  };
}

export function saveCompanyProfile(updates) {
  const profile = getCompanyProfile();
  const toSave = {
    addressLines: updates.addressLines || profile.addressLines,
    gstin: updates.gstin?.trim() || profile.gstin,
    pan: updates.pan?.trim() || profile.pan,
  };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(toSave));
  return getCompanyProfile();
}

export function isCompanyProfileConfigured() {
  return Boolean(localStorage.getItem(STORAGE_KEY));
}

export async function getLogoDataUrl() {
  const response = await fetch(companyConfig.logo);
  const blob = await response.blob();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

export function renderLetterheadHTML(profile, logoSrc) {
  const addressHtml = profile.addressLines.map((line) => `${line}<br/>`).join('');
  return `
    <div style="display:flex;flex-direction:column;align-items:flex-start;">
      <img
        src="${logoSrc}"
        alt="${profile.name}"
        style="max-width:240px;width:240px;height:auto;object-fit:contain;margin-bottom:10px;"
      />
      <p style="font-size:11px;color:#64748b;line-height:1.6;margin:0;">
        ${addressHtml}
        <strong style="color:#475569;">GSTIN:</strong> ${profile.gstin}<br/>
        <strong style="color:#475569;">PAN:</strong> ${profile.pan}<br/>
        ${profile.email} | ${profile.website}
      </p>
    </div>
  `;
}
