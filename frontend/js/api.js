// ─── PuneRentro API Client ───────────────────────────────────────
// Author: Pragati

const API_BASE = 'http://localhost:5000/api';

const api = {
  // Get JWT token from localStorage
  getToken() { return localStorage.getItem('pr_token'); },
  setToken(t) { localStorage.setItem('pr_token', t); },
  removeToken() { localStorage.removeItem('pr_token'); },

  getUser() {
    try { return JSON.parse(localStorage.getItem('pr_user')); } catch { return null; }
  },
  setUser(u) { localStorage.setItem('pr_user', JSON.stringify(u)); },
  removeUser() { localStorage.removeItem('pr_user'); },

  isLoggedIn() { return !!this.getToken(); },

  headers(isFormData = false) {
    const h = {};
    if (!isFormData) h['Content-Type'] = 'application/json';
    const t = this.getToken();
    if (t) h['Authorization'] = `Bearer ${t}`;
    return h;
  },

  async request(method, path, body = null, isFormData = false) {
    const opts = { method, headers: this.headers(isFormData) };
    if (body) opts.body = isFormData ? body : JSON.stringify(body);
    const res = await fetch(API_BASE + path, opts);
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Something went wrong');
    return data;
  },

  // Auth
  async register(payload) {
    const data = await this.request('POST', '/auth/register', payload);
    this.setToken(data.token); this.setUser(data.user);
    return data;
  },
  async login(email, password) {
    const data = await this.request('POST', '/auth/login', { email, password });
    this.setToken(data.token); this.setUser(data.user);
    return data;
  },
  async me() { return this.request('GET', '/auth/me'); },
  logout() { this.removeToken(); this.removeUser(); window.location.href = 'index.html'; },

  // Listings
  async getListings(params = {}) {
    const q = new URLSearchParams(params).toString();
    return this.request('GET', `/listings${q ? '?' + q : ''}`);
  },
  async getListing(id) { return this.request('GET', `/listings/${id}`); },
  async createListing(formData) { return this.request('POST', '/listings', formData, true); },
  async updateListing(id, payload) { return this.request('PUT', `/listings/${id}`, payload); },
  async deleteListing(id) { return this.request('DELETE', `/listings/${id}`); },
  async myListings() { return this.request('GET', '/my-listings'); },

  // Enquiries
  async sendEnquiry(listing_id, message) { return this.request('POST', '/enquiries', { listing_id, message }); },
  async getEnquiries() { return this.request('GET', '/enquiries'); },

  // Areas
  async getAreas() { return this.request('GET', '/areas'); },
};
