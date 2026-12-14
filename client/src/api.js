import axios from 'axios';

export const SERVER = import.meta.env.VITE_SERVER_URL || 'http://localhost:5002';

const api = axios.create({ baseURL: SERVER + '/api', withCredentials: true });

export default api;

export const fileUrl = (p) => SERVER + p;

export const errMsg = (e) => e.response?.data?.error || 'Something went wrong';

export const idr = (n) =>
  new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(n);
