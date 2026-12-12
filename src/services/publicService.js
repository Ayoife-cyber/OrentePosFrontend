import api from './api.js';

export async function getPublicMenu() {
  const { data } = await api.get('/public/menu');
  return data.data;
}
