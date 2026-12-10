import api from './api.js';

export async function getStaff() {
  const { data } = await api.get('/staff');
  return data.data.staff;
}

export async function createStaff(payload) {
  const { data } = await api.post('/staff', payload);
  return data.data.staff;
}

export async function updateStaff(id, payload) {
  const { data } = await api.put(`/staff/${id}`, payload);
  return data.data.staff;
}

export async function deactivateStaff(id) {
  const { data } = await api.delete(`/staff/${id}`);
  return data.data.staff;
}

export async function getStaffActivity(id) {
  const { data } = await api.get(`/staff/${id}/activity`);
  return data.data;
}
