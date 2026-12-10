import api from './api.js';

export async function getSetupStatus() {
  const { data } = await api.get('/auth/setup-status');
  return data.data;
}

export async function setupAdmin(payload) {
  const { data } = await api.post('/auth/setup', payload);
  return data.data;
}

export async function login(credentials) {
  const { data } = await api.post('/auth/login', credentials);
  return data.data;
}

export async function logout() {
  const { data } = await api.post('/auth/logout');
  return data;
}

export async function fetchMe() {
  const { data } = await api.get('/auth/me');
  return data.data;
}

export async function changePassword(payload) {
  const { data } = await api.put('/auth/password', payload);
  return data;
}
