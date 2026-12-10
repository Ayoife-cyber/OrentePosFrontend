import api from './api.js';

export async function getCategories(params = {}) {
  const { data } = await api.get('/categories', { params });
  return data.data.categories;
}

export async function createCategory(payload) {
  const { data } = await api.post('/categories', payload);
  return data.data.category;
}

export async function updateCategory(id, payload) {
  const { data } = await api.put(`/categories/${id}`, payload);
  return data.data.category;
}

export async function deleteCategory(id) {
  const { data } = await api.delete(`/categories/${id}`);
  return data;
}

export async function seedDefaultCategories() {
  const { data } = await api.post('/categories/seed-defaults');
  return data.data;
}
