import { getToken } from './authFetch';

const FALLBACK = 'https://comapi-g6angqhqeud2feas.centralus-01.azurewebsites.net';
const BASE = String(import.meta.env?.VITE_API_URL || FALLBACK).replace(/\/+$/, '').replace(/\/api$/, '');

async function get(path) {
  const token = getToken();
  const res = await fetch(`${BASE}/api${path}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  let data = null;
  try { data = await res.json(); } catch {}
  if (!res.ok) throw new Error(data?.error || `Error ${res.status}`);
  return data;
}

// status: 'all' | 'active' | 'inactive'   ·   price: 'with' | 'without' | 'all'
export const getProductsFiltered = (orgId, { page = 1, limit = 20, q = '', status = 'all', price = 'with' } = {}) => {
  const p = new URLSearchParams({ org_id: orgId, page, limit, status, price });
  if (q) p.set('q', q);
  return get(`/products/list?${p.toString()}`);
};

export const getPriceHistory = (productId, orgId) =>
  get(`/products/${productId}/price-history?org_id=${orgId}`);