import api from './api.js';

export async function getDashboardStats(params = {}) {
  const { data } = await api.get('/reports/dashboard', { params });
  return data.data;
}

export async function getDailyReport(date) {
  const { data } = await api.get('/reports/daily', { params: date ? { date } : {} });
  return data.data;
}

export async function getWeeklyReport() {
  const { data } = await api.get('/reports/weekly');
  return data.data;
}

export async function getMonthlyReport() {
  const { data } = await api.get('/reports/monthly');
  return data.data;
}

export async function getCustomReport(from, to) {
  const { data } = await api.get('/reports/custom', { params: { from, to } });
  return data.data;
}

export async function downloadReportCsv(params = {}) {
  const response = await api.get('/reports/export', { params, responseType: 'blob' });
  const disposition = response.headers['content-disposition'] || '';
  const match = disposition.match(/filename="([^"]+)"/);
  const filename = match ? match[1] : 'pos-sales-report.csv';

  const url = window.URL.createObjectURL(new Blob([response.data], { type: 'text/csv;charset=utf-8;' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);
}
