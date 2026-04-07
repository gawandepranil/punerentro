// ─── PuneRentro Listings Page JS ─────────────────────────────────
// Author: Pragati

let currentPage = 0;
const PER_PAGE = 9;

async function loadAreas() {
  const sel = document.getElementById('fArea');
  if (!sel) return;
  try {
    const areas = await api.getAreas();
    areas.forEach(a => { const opt = document.createElement('option'); opt.value = a; opt.textContent = a; sel.appendChild(opt); });
  } catch {}
}

function getFilters() {
  return {
    type: document.getElementById('fType')?.value || '',
    area: document.getElementById('fArea')?.value || '',
    min_price: document.getElementById('fMinPrice')?.value || '',
    max_price: document.getElementById('fMaxPrice')?.value || '',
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
  document.getElementById('fType').value = '';
  document.getElementById('fArea').value = '';
  document.getElementById('fMinPrice').value = '';
  document.getElementById('fMaxPrice').value = '';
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
  } catch {
    // Fallback sample data
    const samples = getSamples().filter(l => {
      if (filters.type && l.listing_type !== filters.type) return false;
      if (filters.area && !l.area.toLowerCase().includes(filters.area.toLowerCase())) return false;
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
    { id: 1, title: 'Spacious Room in Baner', price: 7500, area: 'Baner', listing_type: 'room', amenities: 'wifi,ac,parking', owner_name: 'Rahul Sharma', images: [] },
    { id: 2, title: 'Girls PG near Hinjewadi IT Park', price: 6000, area: 'Hinjewadi', listing_type: 'pg', amenities: 'wifi,meals,laundry', owner_name: 'Anjali Patil', images: [] },
    { id: 3, title: '2BHK Flat for Sharing in Kothrud', price: 9000, area: 'Kothrud', listing_type: 'flat', amenities: 'wifi,parking,gym', owner_name: 'Rahul Sharma', images: [] },
    { id: 4, title: 'Affordable PG in Koregaon Park', price: 5500, area: 'Koregaon Park', listing_type: 'pg', amenities: 'wifi,meals', owner_name: 'Anjali Patil', images: [] },
    { id: 5, title: 'Studio Apartment in Viman Nagar', price: 12000, area: 'Viman Nagar', listing_type: 'flat', amenities: 'wifi,ac,parking', owner_name: 'Rahul Sharma', images: [] },
    { id: 6, title: 'Roommate Needed in Wakad', price: 5000, area: 'Wakad', listing_type: 'roommate', amenities: 'wifi,gym', owner_name: 'Anjali Patil', images: [] },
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
