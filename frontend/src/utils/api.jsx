import axios from 'axios';

const JAVA_API = import.meta.env.VITE_JAVA_API_URL || 'http://localhost:8080';
const PYTHON_API = import.meta.env.VITE_PYTHON_API_URL || 'http://localhost:8000';

export const javaApi = axios.create({ baseURL: JAVA_API });
export const pythonApi = axios.create({ baseURL: PYTHON_API });

// Attach JWT to Java API calls
javaApi.interceptors.request.use((config) => {
  const token = localStorage.getItem('st_token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Auto-logout on 401
javaApi.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401) {
      localStorage.removeItem('st_token');
      localStorage.removeItem('st_user');
      window.location.href = '/login';
    }
    return Promise.reject(err);
  }
);

// Auth
export const authApi = {
  register: (data) => javaApi.post('/api/auth/register', data),
  login: (data) => javaApi.post('/api/auth/login', data),
  activate: (token) => javaApi.get(`/api/auth/activate?token=${token}`),
  resendActivation: (email) => javaApi.post(`/api/auth/resend-activation?email=${email}`),
};

// Stocks (from Java)
export const stocksApi = {
  getAll: () => javaApi.get('/api/stocks/public/all'),
  search: (q) => javaApi.get(`/api/stocks/public/search?q=${encodeURIComponent(q)}`),
  count: () => javaApi.get('/api/stocks/public/count'),
};

// Market data (from Python)
export const marketApi = {
  getPrice: (symbol) => pythonApi.get(`/api/prices/${symbol}`),
  getBatchPrices: (symbols) => pythonApi.post('/api/prices/batch', symbols),
  getHistory: (symbol, period) => pythonApi.get(`/api/history/${symbol}?period=${period}`),
  getInfo: (symbol) => pythonApi.get(`/api/info/${symbol}`),
  getMarketStatus: () => pythonApi.get('/api/market-status'),
};

// Watchlists (from Java)
export const watchlistApi = {
  getAll: () => javaApi.get('/api/watchlists'),
  create: (data) => javaApi.post('/api/watchlists', data),
  update: (id, data) => javaApi.put(`/api/watchlists/${id}`, data),
  delete: (id) => javaApi.delete(`/api/watchlists/${id}`),
  addStock: (id, data) => javaApi.post(`/api/watchlists/${id}/stocks`, data),
  removeStock: (id, stockId) => javaApi.delete(`/api/watchlists/${id}/stocks/${stockId}`),
};

// Groups (from Java)
export const groupApi = {
  getAll: () => javaApi.get('/api/groups'),
  create: (data) => javaApi.post('/api/groups', data),
  addWatchlist: (gId, wId) => javaApi.post(`/api/groups/${gId}/watchlists/${wId}`),
  delete: (id) => javaApi.delete(`/api/groups/${id}`),
};

// Paper trading (from Java)
export const tradingApi = {
  getPortfolio:    () => javaApi.get('/api/trading/portfolio'),
  getOrders:       () => javaApi.get('/api/trading/orders'),
  getEquityCurve:  () => javaApi.get('/api/trading/equity-curve'),
  placeStockOrder: (data) => javaApi.post('/api/trading/orders/stock', data),
  placeOptionOrder:(data) => javaApi.post('/api/trading/orders/option', data),
  resetAccount:    () => javaApi.post('/api/trading/account/reset'),
};

// Options market data (from Python)
export const optionsApi = {
  getExpirations: (symbol) => pythonApi.get(`/api/options/${symbol}/expirations`),
  getChain:       (symbol, expiration) => pythonApi.get(`/api/options/${symbol}/chain?expiration=${expiration}`),
  getQuote:       (symbol, expiration, strike, type) =>
    pythonApi.get(`/api/options/${symbol}/quote?expiration=${expiration}&strike=${strike}&type=${type}`),
};
