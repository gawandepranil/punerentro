// ─── PuneRentro Listings Page JS ─────────────────────────────────
// Author: Pragati

let currentPage = 0;
const PER_PAGE = 9;

const socket = io('http://localhost:5000');
socket.on('connect', () => console.log('Live updates connected'));
socket.on('newListing', () => {
  showToast('New listing live! Reloading browse results...', 'success');
  loadListings();
});

async function loadAreas() {
  const sel = document.getElementById('fArea');
  if (!sel) return;
  try {
    const areas = await api.getAreas();
    areas.forEach(a => { const opt = document.createElement('option'); opt.value = a; opt.textContent = a; sel.appendChild(opt); });
  } catch {}
}

function getFilters() {
  const amenities = Array.from(document.querySelectorAll('input[type="checkbox"]:checked')).map(cb => cb.value).join(',');
  return {
    search: document.getElementById('fSearch')?.value || '',
    type: document.getElementById('fType')?.value || '',
    area: document.getElementById('fArea')?.value || '',
    bhk_type: document.getElementById('fBHK')?.value || '',
    min_price: document.getElementById('fMinPrice')?.value || '',
    max_price: document.getElementById('fMaxPrice')?.value || '',
    sort: document.getElementById('sortSelect')?.value || '',
    amenities: amenities || '',
    gender: document.querySelector('input[name="gender"]:checked')?.value || '',
    limit: PER_PAGE,
    offset: currentPage * PER_PAGE,
  };
}

function applyFilters(page = 0) {
  currentPage = page;
  loadListings();
}

function resetFilters() {
  document.getElementById('fSearch').value = '';
  document.getElementById('fType').value = '';
  document.getElementById('fArea').value = '';
  document.getElementById('fBHK').value = '';
  document.getElementById('fMinPrice').value = '';
  document.getElementById('fMaxPrice').value = '';
  document.querySelectorAll('input[type="checkbox"]').forEach(cb => cb.checked = false);
  document.querySelector('input[name="gender"]').checked = true;
  applyFilters();
}

async function loadListings() {
  const grid = document.getElementById('listingsGrid');
  const countEl = document.getElementById('resultsCount');
  grid.innerHTML = '<div class="listing-skeleton"></div>'.repeat(4);
  const filters = getFilters();
  const clean = Object.fromEntries(Object.entries(filters).filter(([,v]) => v !== ''));
  try {
    const { listings, total } = await api.getListings(clean);
    countEl.innerHTML = `<strong>${total}</strong> listings found`;
    if (!listings.length) {
      grid.innerHTML = `<div class="empty-state" style="grid-column:1/-1"><div class="empty-icon">🔍</div><h3>No listings found</h3><p>Try adjusting your filters or <a href="post-listing.html" style="color:var(--primary)">post the first one!</a></p></div>`;
      return;
    }
    grid.innerHTML = listings.map(renderListingCard).join('');
    renderPagination(total);
    if (!document.querySelector('.live-badge')) {
      document.getElementById('resultsCount').insertAdjacentHTML('beforeend', '<span class="live-badge">Live</span>');
    }
  } catch {
    // Fallback sample data
    const samples = getSamples().filter(l => {
      if (filters.type && l.listing_type !== filters.type) return false;
      if (filters.area && !l.area.toLowerCase().includes(filters.area.toLowerCase())) return false;
      if (filters.search && !(`${l.title} ${l.description || ''} ${l.area} ${l.address || ''}`.toLowerCase().includes(filters.search.toLowerCase()))) return false;
      if (filters.bhk_type && l.bhk_type !== filters.bhk_type) return false;
      if (filters.min_price && Number(l.price) < Number(filters.min_price)) return false;
      if (filters.max_price && Number(l.price) > Number(filters.max_price)) return false;
      if (filters.amenities) {
        const required = filters.amenities.split(',');
        if (!required.every(r => l.amenities?.toLowerCase().includes(r.toLowerCase()))) return false;
      }
      if (filters.gender && l.preferred_gender && l.preferred_gender !== 'any' && l.preferred_gender !== filters.gender) return false;
      return true;
    });
    countEl.innerHTML = `<strong>${samples.length}</strong> listings found`;
    grid.innerHTML = samples.length ? samples.map(renderListingCard).join('') :
      `<div class="empty-state" style="grid-column:1/-1"><div class="empty-icon">🔍</div><h3>No listings found</h3><p>Try adjusting your filters</p></div>`;
  }
}

function renderPagination(total) {
  const pages = Math.ceil(total / PER_PAGE);
  const pag = document.getElementById('pagination');
  if (!pag || pages <= 1) { if (pag) pag.innerHTML = ''; return; }
  pag.innerHTML = Array.from({ length: pages }, (_, i) =>
    `<button onclick="applyFilters(${i})" style="padding:8px 14px;border-radius:8px;border:1px solid var(--border);font-weight:600;background:${i===currentPage?'var(--primary)':'#fff'};color:${i===currentPage?'#fff':'var(--text)'};">${i + 1}</button>`
  ).join('');
}

function getSamples() {
  return [
    { id: 1, title: 'Spacious Room in Baner', price: 7500, area: 'Baner', listing_type: 'room', bhk_type: '1BHK', preferred_gender: 'any', amenities: 'wifi,ac,parking', owner_name: 'Rahul Sharma', images: [] },
    { id: 2, title: 'Girls PG near Hinjewadi IT Park', price: 6000, area: 'Hinjewadi', listing_type: 'pg', bhk_type: 'Studio', preferred_gender: 'female', amenities: 'wifi,meals,laundry', owner_name: 'Anjali Patil', images: [] },
    { id: 3, title: '2BHK Flat for Sharing in Kothrud', price: 9000, area: 'Kothrud', listing_type: 'flat', bhk_type: '2BHK', preferred_gender: 'any', amenities: 'wifi,parking,gym', owner_name: 'Rahul Sharma', images: [] },
    { id: 4, title: 'Affordable PG in Koregaon Park', price: 5500, area: 'Koregaon Park', listing_type: 'pg', bhk_type: 'Studio', preferred_gender: 'male', amenities: 'wifi,meals', owner_name: 'Anjali Patil', images: [] },
    { id: 5, title: 'Studio Apartment in Viman Nagar', price: 12000, area: 'Viman Nagar', listing_type: 'flat', bhk_type: 'Studio', preferred_gender: 'any', amenities: 'wifi,ac,parking', owner_name: 'Rahul Sharma', images: [] },
    { id: 6, title: 'Roommate Needed in Wakad', price: 5000, area: 'Wakad', listing_type: 'roommate', bhk_type: '1BHK', preferred_gender: 'male', amenities: 'wifi,gym', owner_name: 'Anjali Patil', images: [] },
    { id: 7, title: 'Premium Flat in Kalyani Nagar', price: 18000, area: 'Kalyani Nagar', listing_type: 'flat', bhk_type: '3BHK', preferred_gender: 'any', amenities: 'wifi,ac,parking,security', owner_name: 'Sneha Joshi', images: [] },
    { id: 8, title: 'Budget Room near FC Road', price: 6500, area: 'FC Road', listing_type: 'room', bhk_type: '1BHK', preferred_gender: 'any', amenities: 'wifi,laundry', owner_name: 'Vikram Patel', images: [] },
    { id: 9, title: 'Female PG near Aundh', price: 7000, area: 'Aundh', listing_type: 'pg', bhk_type: 'Studio', preferred_gender: 'female', amenities: 'wifi,meals,laundry,security', owner_name: 'Pooja Kulkarni', images: [] },
    { id: 10, title: 'Flat Share in Camp Area', price: 10000, area: 'Camp', listing_type: 'flat', bhk_type: '2BHK', preferred_gender: 'any', amenities: 'wifi,parking', owner_name: 'Amit Deshmukh', images: [] },
    { id: 11, title: 'Private Room near Deccan', price: 8500, area: 'Deccan', listing_type: 'room', bhk_type: '1BHK', preferred_gender: 'any', amenities: 'wifi,ac', owner_name: 'Nisha Rane', images: [] },
    { id: 12, title: 'PG for Working Professionals in Hadapsar', price: 6500, area: 'Hadapsar', listing_type: 'pg', bhk_type: 'Studio', preferred_gender: 'any', amenities: 'wifi,meals,security', owner_name: 'Manish Kulkarni', images: [] },
    { id: 13, title: 'Roommate Wanted in Magarpatta', price: 9500, area: 'Magarpatta', listing_type: 'roommate', bhk_type: '2BHK', preferred_gender: 'female', amenities: 'wifi,parking,gym', owner_name: 'Sneha Patil', images: [] },
    { id: 14, title: 'Luxury Flat near Koregaon Park', price: 22000, area: 'Koregaon Park', listing_type: 'flat', bhk_type: '3BHK', preferred_gender: 'any', amenities: 'wifi,ac,parking,security,gym', owner_name: 'Rohit Shah', images: [] },
    { id: 15, title: 'Cozy Room in Baner Road', price: 7200, area: 'Baner', listing_type: 'room', bhk_type: '1BHK', preferred_gender: 'male', amenities: 'wifi,ac', owner_name: 'Neha More', images: [] },
  ];
}

// Pre-fill from URL params
const urlParams = new URLSearchParams(window.location.search);
if (urlParams.get('type')) {
  const el = document.getElementById('fType');
  if (el) el.value = urlParams.get('type');
}
if (urlParams.get('area')) {
  const el = document.getElementById('fArea');
  if (el) el.value = urlParams.get('area');
}

loadAreas();
loadListings();
setInterval(loadListings, 30000); // refresh listings every 30 seconds for live updates

