const rawApiBaseUrl = import.meta.env?.VITE_API_URL || 'http://localhost:3000';

const normalizedBaseUrl = String(rawApiBaseUrl).replace(/\/+$/, '');

export const LOGOS_BASE_URL = `${normalizedBaseUrl}/logos/`;

export const buildLogoUrl = (filename) => {
  if (!filename) return '';
  return `${LOGOS_BASE_URL}${filename}`;
};

export default buildLogoUrl;

