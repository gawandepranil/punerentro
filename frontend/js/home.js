// ─── PuneRentro Home Page JS ─────────────────────────────────────
// Author: Pragati

async function loadHomeListings() {
  const grid = document.getElementById('homeListings');
  if (!grid) return;
  try {
    const { listings, total } = await api.getListings({ limit: 6 });
    document.getElementById('statListings')?.textContent = `${total}+`;
    if (!listings.length) {
      grid.innerHTML = `<div class="empty-state" style="grid-column:1/-1"><div class="empty-icon">🏠</div><h3>No listings yet</h3><p>Be the first to post a listing!</p><a href="post-listing.html" class="btn-primary">Post Listing</a></div>`;
      return;
    }
    grid.innerHTML = listings.map(renderListingCard).join('');
  } catch (e) {
    const samples = getSampleListings();
    document.getElementById('statListings')?.textContent = `${samples.length}+`;
    grid.innerHTML = samples.map(renderListingCard).join('');
  }
}

function getSampleListings() {
  return [
    { id: 1, title: 'Spacious Room in Baner', price: 7500, area: 'Baner', listing_type: 'room', amenities: 'wifi,ac,parking', owner_name: 'Rahul Sharma', images: [] },
    { id: 2, title: 'Girls PG near Hinjewadi IT Park', price: 6000, area: 'Hinjewadi', listing_type: 'pg', amenities: 'wifi,meals,laundry', owner_name: 'Anjali Patil', images: [] },
    { id: 3, title: '2BHK Flat for Sharing in Kothrud', price: 9000, area: 'Kothrud', listing_type: 'flat', amenities: 'wifi,parking,gym', owner_name: 'Rahul Sharma', images: [] },
    { id: 4, title: 'Affordable PG in Koregaon Park', price: 5500, area: 'Koregaon Park', listing_type: 'pg', amenities: 'wifi,meals', owner_name: 'Anjali Patil', images: [] },
    { id: 5, title: 'Studio Apartment in Viman Nagar', price: 12000, area: 'Viman Nagar', listing_type: 'flat', amenities: 'wifi,ac,parking', owner_name: 'Rahul Sharma', images: [] },
    { id: 6, title: 'Roommate Needed in Wakad', price: 5000, area: 'Wakad', listing_type: 'roommate', amenities: 'wifi,gym', owner_name: 'Anjali Patil', images: [] },
  ];
}

loadHomeListings();
