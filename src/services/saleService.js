import api from './api.js';

export async function createSale(payload) {
  const { data } = await api.post('/sales', payload);
  return data.data;
}

export async function getSales(params = {}) {
  const { data } = await api.get('/sales', { params });
  return data.data;
}

export async function getSale(id) {
  const { data } = await api.get(`/sales/${id}`);
  return data.data.sale;
}

export async function getSaleReceipt(id) {
  const { data } = await api.get(`/sales/${id}/receipt`);
  return data.data;
}

export async function recordSalePayment(id, payload) {
  const { data } = await api.post(`/sales/${id}/payments`, payload);
  return data.data.sale;
}

export async function authorizeSaleRefund(id, payload) {
  const { data } = await api.post(`/sales/${id}/refunds`, payload);
  return data.data.sale;
}
