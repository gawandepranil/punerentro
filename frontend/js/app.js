// ─── PuneRentro Shared App JS ────────────────────────────────────
// Author: Pragati

// ── Navbar scroll effect
window.addEventListener('scroll', () => {
  document.getElementById('navbar')?.classList.toggle('scrolled', window.scrollY > 20);
});

// ── Hamburger menu
function toggleMobileMenu() {
  let mobileNav = document.getElementById('mobileNav');
  if (!mobileNav) {
    mobileNav = document.createElement('nav');
    mobileNav.id = 'mobileNav';
    mobileNav.className = 'mobile-nav';
    mobileNav.innerHTML = `
      <a href="index.html">Home</a>
      <a href="listings.html">Browse</a>
      <a href="listings.html?type=pg">PGs</a>
      <a href="listings.html?type=room">Rooms</a>
      <a href="listings.html?type=flat">Flats</a>
      <a href="about.html">About</a>
      <hr style="margin:8px 0;border:none;border-top:1px solid var(--border)"/>
      ${api.isLoggedIn() ? `<a href="dashboard.html">My Dashboard</a><a href="#" onclick="api.logout()">Logout</a>` : `<a href="login.html">Login</a><a href="register.html">List Free</a>`}
    `;
    document.body.appendChild(mobileNav);
  }
  mobileNav.classList.toggle('open');
}

document.getElementById('hamburger')?.addEventListener('click', toggleMobileMenu);

// ── Update nav for logged-in users
function updateNav() {
  const navActions = document.getElementById('navActions');
  if (!navActions) return;
  if (api.isLoggedIn()) {
    const user = api.getUser();
    navActions.innerHTML = `
      <a href="post-listing.html" class="btn-ghost">+ List Property</a>
      <a href="dashboard.html" class="btn-primary">👤 ${user?.name?.split(' ')[0] || 'Account'}</a>
    `;
  }
}
updateNav();

// ── Toast notification
function showToast(msg, type = 'success') {
  let t = document.getElementById('toast');
  if (!t) { t = document.createElement('div'); t.id = 'toast'; t.className = 'toast'; document.body.appendChild(t); }
  t.textContent = msg;
  t.className = `toast ${type} show`;
  setTimeout(() => t.classList.remove('show'), 3500);
}

// ── Listing card renderer
function renderListingCard(l) {
  const img = l.images?.[0]
    ? `<img src="${l.images[0]}" alt="${l.title}" loading="lazy"/>`
    : `<div class="listing-img-placeholder">${l.listing_type === 'pg' ? '🏢' : l.listing_type === 'flat' ? '🏠' : l.listing_type === 'roommate' ? '🤝' : '🛏️'}</div>`;
  const badgeClass = { pg: 'pg', flat: 'flat', roommate: 'roommate', room: '' }[l.listing_type] || '';
  const amenities = l.amenities ? l.amenities.split(',').slice(0, 3).map(a =>
    `<span class="tag">${amenityIcon(a.trim())} ${a.trim()}</span>`).join('') : '';
  const initials = l.owner_name?.split(' ').map(n => n[0]).join('').toUpperCase() || '?';
  const avatar = l.owner_avatar
    ? `<img src="${l.owner_avatar}" alt="${l.owner_name}"/>`
    : `<span>${initials}</span>`;
  const rating = l.owner_rating ? `<div class="owner-rating">⭐ ${Number(l.owner_rating).toFixed(1)}</div>` : '';
  const verified = l.owner_verified ? '<span class="verified-badge">✓ Verified</span>' : '';
  const saveBtn = api.isLoggedIn() ? `<button class="save-btn" onclick="toggleSave(${l.id}, event)" data-saved="${l.is_saved || false}">${l.is_saved ? '❤️' : '🤍'}</button>` : '';

  return `
    <div class="listing-card" onclick="window.location='listing.html?id=${l.id}'">
      <div class="listing-img">
        ${img}
        <span class="listing-badge ${badgeClass}">${l.listing_type}</span>
        ${saveBtn}
      </div>
      <div class="listing-body">
        <div class="listing-price">₹${Number(l.price).toLocaleString('en-IN')}<span>/mo</span></div>
        <div class="listing-title">${escHtml(l.title)}</div>
        <div class="listing-address">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>
          ${escHtml(l.area || l.address?.split(',')[0] || '')}
        </div>
        ${amenities ? `<div class="listing-tags">${amenities}</div>` : ''}
        <div class="listing-owner">
          <div class="owner-avatar">${avatar}</div>
          <div class="owner-info">
            <span class="owner-name">${escHtml(l.owner_name || '')} ${verified}</span>
            ${rating}
          </div>
        </div>
      </div>
    </div>`;
}

function amenityIcon(a) {
  const icons = { wifi: '📶', ac: '❄️', parking: '🅿️', meals: '🍽️', laundry: '🧺', gym: '💪', security: '🔒', water: '💧', electricity: '⚡' };
  return icons[a.toLowerCase()] || '✓';
}

function escHtml(s) {
  if (!s) return '';
  return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

async function toggleSave(listingId, event) {
  event.stopPropagation();
  if (!api.isLoggedIn()) {
    showToast('Please login to save listings', 'error');
    return;
  }
  const btn = event.target;
  const isSaved = btn.dataset.saved === 'true';
  try {
    if (isSaved) {
      await api.unsaveListing(listingId);
      btn.textContent = '🤍';
      btn.dataset.saved = 'false';
      showToast('Listing removed from saved');
    } else {
      await api.saveListing(listingId);
      btn.textContent = '❤️';
      btn.dataset.saved = 'true';
      showToast('Listing saved!');
    }
  } catch (err) {
    showToast(err.message, 'error');
  }
}

// ── Hero search
function doSearch() {
  const area = document.getElementById('heroSearch')?.value || '';
  const type = document.getElementById('heroType')?.value || '';
  const params = new URLSearchParams();
  if (area) params.set('area', area);
  if (type) params.set('type', type);
  window.location.href = 'listings.html?' + params.toString();
}

document.getElementById('heroSearch')?.addEventListener('keypress', (e) => {
  if (e.key === 'Enter') doSearch();
});
