// ─── PuneRentro API Client ───────────────────────────────────────
// Author: Pragati

const API_BASE = 'http://localhost:5000/api';

const api = {
  getToken() { return localStorage.getItem('pr_token'); },
  setToken(t) { localStorage.setItem('pr_token', t); },
  removeToken() { localStorage.removeItem('pr_token'); },

  getUser() {
    try { return JSON.parse(localStorage.getItem('pr_user')); } catch { return null; }
  },
  setUser(u) { localStorage.setItem('pr_user', JSON.stringify(u)); },
  removeUser() { localStorage.removeItem('pr_user'); },

  isLoggedIn() { return !!this.getToken(); },

  // Role helpers
  isAdmin()         { return this.getUser()?.role === 'admin'; },
  isAgent()         { return this.getUser()?.role === 'agent'; },
  isCustomer()      { return this.getUser()?.role === 'customer'; },
  isApprovedAgent() { return this.isAgent() && this.getUser()?.agent_approved === true; },
  getRole()         { return this.getUser()?.role || 'customer'; },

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
    if (!res.ok) {
      if (data.errors && Array.isArray(data.errors)) {
        throw new Error(data.errors.map(e => e.msg).join(', '));
      }
      throw new Error(data.error || 'Something went wrong');
    }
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
  async getMyEnquiries() { return this.request('GET', '/my-enquiries'); },

  // Saved Listings
  async saveListing(listing_id) { return this.request('POST', '/saved-listings', { listing_id }); },
  async unsaveListing(listing_id) { return this.request('DELETE', `/saved-listings/${listing_id}`); },
  async getSavedListings() { return this.request('GET', '/saved-listings'); },

  // Reviews
  async createReview(to_user_id, listing_id, rating, comment) { return this.request('POST', '/reviews', { to_user_id, listing_id, rating, comment }); },
  async getReviews(userId) { return this.request('GET', `/reviews/${userId}`); },

  // Messages
  async sendMessage(to_user_id, listing_id, message) { return this.request('POST', '/messages', { to_user_id, listing_id, message }); },
  async getMessages(userId) { return this.request('GET', `/messages/${userId}`); },
  async getConversations() { return this.request('GET', '/conversations'); },

  // Bookings
  async createBooking(listing_id, move_in_date, duration_months, documents_note) {
    return this.request('POST', '/bookings', { listing_id, move_in_date, duration_months, documents_note });
  },
  async getMyBookings()       { return this.request('GET', '/bookings/my'); },
  async getReceivedBookings() { return this.request('GET', '/bookings/received'); },
  async getBooking(id)        { return this.request('GET', `/bookings/${id}`); },
  async updateBookingStatus(id, status, owner_notes) { return this.request('PUT', `/bookings/${id}/status`, { status, owner_notes }); },
  async payBooking(id, payment_method, payment_ref)  { return this.request('PUT', `/bookings/${id}/pay`,    { payment_method, payment_ref }); },

  // Verification
  async sendVerificationCode(type) { return this.request('POST', '/verification/send', { type }); },
  async verifyCode(code, type) { return this.request('POST', '/verification/verify', { code, type }); },

  // Reports
  async report(listing_id, reported_user_id, reason, description) { return this.request('POST', '/reports', { listing_id, reported_user_id, reason, description }); },

  // Admin - Stats & Reports
  async getAdminStats()            { return this.request('GET', '/admin/stats'); },
  async getAdminReports()          { return this.request('GET', '/admin/reports'); },
  async updateReportStatus(id, s)  { return this.request('PUT', `/admin/reports/${id}`, { status: s }); },

  // Admin - User Management
  async getAdminUsers()            { return this.request('GET', '/admin/users'); },
  async banUser(id, is_banned)     { return this.request('PUT', `/admin/users/${id}/ban`, { is_banned }); },
  async changeUserRole(id, role)   { return this.request('PUT', `/admin/users/${id}/role`, { role }); },

  // Admin - Agent Approval
  async getPendingAgents()         { return this.request('GET', '/admin/agents/pending'); },
  async approveAgent(id, approved) { return this.request('PUT', `/admin/agents/${id}/approve`, { approved }); },

  // Admin - Listing Management
  async getAdminListings()         { return this.request('GET', '/admin/listings'); },
  async verifyListing(id, verified){ return this.request('PUT', `/admin/listings/${id}/verify`, { verified }); },
  async adminDeleteListing(id)     { return this.request('DELETE', `/admin/listings/${id}`); },

  // Admin - Bookings
  async getAdminBookings()         { return this.request('GET', '/admin/bookings'); },

  // Areas
  async getAreas() { return this.request('GET', '/areas'); },
};
