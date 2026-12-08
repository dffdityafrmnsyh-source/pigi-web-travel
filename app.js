// ==================== APPLICATION STATE & LOGIC ====================
const state = {
  activeTab: 'home',
  exploreMode: 'destinasi',
  selectedCity: 'all',
  selectedCategory: 'all',
  directoryFilter: 'all',
  savedIds: ['taman-sari', 'pulau-padar'],
  subscription: { plan: 'free', label: 'Gratis', active: false },
  user: { name: 'Wisatawan Tamu (Demo)', email: 'tamu@pigi.id', preferences: ['Budaya & Sejarah', 'Hidden Gems', 'Wisata Alam', 'Gaya Santai'] },
  destinations: [...DESTINATIONS],
  itineraryDays: [],
  savedTrips: [
    { id: 'trip-init', title: 'Eksplorasi Jogja 2 Hari', city: 'Yogyakarta', date: '2026-12-14', travelers: 2, totalEst: 480000 }
  ],
  reports: [],
  daynMessages: [
    { role: 'bot', text: 'Halo! Aku Dayn, teman perjalananmu. Mau menjelajahi Indonesia ke mana hari ini?', links: [] }
  ],
  videoPlaying: false,
  videoProgress: 0,
  videoSubIndex: 0,
  videoInterval: null,
  showSubtitles: true,
  testimonials: [...INITIAL_TESTIMONIALS],
  testimonialFilter: 'all',
  mapRegion: 'all',
  simulateFull: false,
  selectedNusantaraId: 'nus-63',
  fullOverrides: { 'nus-55': true, 'nus-63': true, 'pulau-padar': true, 'candi-prambanan': true },
  daynContext: { lastProvince: null, lastDest: null, lastCategory: null, lastBudget: null }
};

try {
  const savedLocal = localStorage.getItem('pigi_saved_ids');
  if (savedLocal) state.savedIds = JSON.parse(savedLocal);
} catch (e) {}

function persistSaved() {
  try { localStorage.setItem('pigi_saved_ids', JSON.stringify(state.savedIds)); } catch (e) {}
}

// ==================== UTILITIES ====================
function formatRp(num) {
  if (num === 0) return 'Gratis';
  if (num === null || num === undefined || isNaN(num)) return 'Informasi belum tersedia';
  return 'Rp' + Number(num).toLocaleString('id-ID');
}

function showToast(msg) {
  const box = document.getElementById('toastBox');
  box.textContent = msg;
  box.classList.remove('hidden');
  clearTimeout(window._toastTimer);
  window._toastTimer = setTimeout(() => box.classList.add('hidden'), 2600);
}

function hasPremiumAccess(city) {
  if (!state.subscription.active) return false;
  if (state.subscription.plan === 'monthly' || state.subscription.plan === 'annual') return true;
  if (state.subscription.plan === 'city_jogja' && (city === 'Yogyakarta' || city === 'Sleman')) return true;
  return false;
}

// ==================== NAVIGATION ====================
function navigateTo(tab) {
  state.activeTab = tab;
  document.querySelectorAll('.view-section').forEach(el => el.classList.add('hidden'));
  document.getElementById('view-' + tab).classList.remove('hidden');

  document.querySelectorAll('.nav-btn').forEach(btn => {
    const isCurrent = btn.getAttribute('data-nav') === tab;
    btn.classList.toggle('bg-[#88AB8E]', isCurrent);
    btn.classList.toggle('text-white', isCurrent);
    btn.classList.toggle('text-[#526058]', !isCurrent);
  });

  window.scrollTo({ top: 0, behavior: 'smooth' });
  if (tab === 'explore') renderExplore();
  if (tab === 'saved') renderSaved();
  if (tab === 'planner') renderPlanner();
  if (tab === 'profile') renderProfile();
  if (tab === 'map') setTimeout(() => { initOrRefreshMap(); }, 60);
  lucide.createIcons();
}

function exploreCity(citySlug) {
  state.selectedCity = citySlug;
  state.selectedCategory = 'all';
  state.exploreMode = 'destinasi';
  navigateTo('explore');
}

function exploreCategory(catId) {
  state.selectedCategory = catId;
  state.selectedCity = 'all';
  state.exploreMode = 'destinasi';
  navigateTo('explore');
}

function handleHeroSearch(e) {
  e.preventDefault();
  const q = document.getElementById('heroSearchInput').value.trim();
  navigateTo('explore');
  document.getElementById('exploreSearchInput').value = q;
  renderExplore();
}

// ==================== HERO CAROUSEL ====================
const heroCaptions = [
  'Pulau Padar, Labuan Bajo — NTT',
  'Candi Prambanan, Sleman — DI Yogyakarta',
  'Kampung Wisata Taman Sari — Kota Yogyakarta'
];
let heroIdx = 0;
setInterval(() => {
  const slides = document.querySelectorAll('.hero-slide');
  if (!slides.length) return;
  slides[heroIdx].classList.remove('opacity-100');
  slides[heroIdx].classList.add('opacity-0');
  heroIdx = (heroIdx + 1) % slides.length;
  slides[heroIdx].classList.remove('opacity-0');
  slides[heroIdx].classList.add('opacity-100');
  const cap = document.getElementById('heroSlideCaption');
  if (cap) cap.textContent = heroCaptions[heroIdx];
}, 5500);

// ==================== CARD RENDERER ====================
function createDestCard(d, horizontal = false) {
  const isSaved = state.savedIds.includes(d.id);
  const wrapClass = horizontal ? 'min-w-[280px] sm:min-w-[310px] snap-start' : '';
  const priceLabel = d.ticketPrice === 0 ? 'Gratis Masuk' : 'Mulai ' + formatRp(d.ticketPrice);
  return `
    <article class="${wrapClass} bg-[#F2F1EB] rounded-[22px] overflow-hidden border border-[#AFC8AD]/50 shadow-sm card-lift flex flex-col justify-between">
      <div>
        <div class="relative h-48 overflow-hidden cursor-pointer" onclick="openDetail('${d.id}')">
          <img src="${d.image}" alt="${d.name}" class="w-full h-full object-cover transition duration-500 hover:scale-105" />
          <div class="absolute top-3 left-3 flex flex-wrap gap-1.5">
            <span class="px-2.5 py-1 rounded-full bg-[#F2F1EB]/90 backdrop-blur-sm text-[#1C3124] text-[11px] font-semibold">${d.categories[0]}</span>
          </div>
          <button type="button" onclick="event.stopPropagation(); toggleSave('${d.id}')" aria-label="Simpan ${d.name}" class="absolute top-3 right-3 w-9 h-9 rounded-full bg-[#F2F1EB]/90 backdrop-blur-sm flex items-center justify-center shadow hover:scale-110 transition">
            <i data-lucide="heart" class="w-4 h-4 ${isSaved ? 'fill-[#88AB8E] text-[#88AB8E]' : 'text-[#1C3124]'}"></i>
          </button>
          <span class="absolute bottom-3 left-3 px-2.5 py-1 rounded-full bg-[#1C3124]/80 text-[#F2F1EB] text-[11px] font-medium backdrop-blur-sm">
            ${priceLabel}
          </span>
        </div>
        <div class="p-4 cursor-pointer" onclick="openDetail('${d.id}')">
          <div class="flex items-center gap-1 text-xs font-medium text-[#88AB8E]">
            <i data-lucide="map-pin" class="w-3.5 h-3.5"></i>
            <span>${d.city}, ${d.province}</span>
          </div>
          <h3 class="font-editorial text-lg font-bold text-[#1C3124] mt-1 leading-snug">${d.name}</h3>
          <p class="text-xs text-[#526058] mt-1.5 line-clamp-2 leading-relaxed">${d.shortDesc}</p>
        </div>
      </div>
      <div class="px-4 pb-4 pt-1 flex items-center justify-between gap-2 border-t border-[#EEE7DA]">
        <span class="text-[11px] text-[#526058] flex items-center gap-1">
          <i data-lucide="badge-check" class="w-3.5 h-3.5 text-[#88AB8E]"></i>
          Terverifikasi
        </span>
        <button type="button" onclick="openDetail('${d.id}')" class="text-xs font-semibold text-[#1C3124] hover:text-[#88AB8E] flex items-center gap-1 transition">
          <span>Lihat Panduan</span>
          <i data-lucide="arrow-up-right" class="w-3.5 h-3.5"></i>
        </button>
      </div>
    </article>
  `;
}

function toggleSave(id) {
  const idx = state.savedIds.indexOf(id);
  if (idx > -1) {
    state.savedIds.splice(idx, 1);
    showToast('Dihapus dari daftar Tersimpan');
  } else {
    state.savedIds.push(id);
    showToast('Disimpan ke daftar Tersimpan');
  }
  persistSaved();
  renderHome();
  if (state.activeTab === 'explore') renderExplore();
  if (state.activeTab === 'saved') renderSaved();
}

// ==================== RENDER HOME ====================
function renderHome() {
  const featured = state.destinations.filter(d => d.isFeatured);
  document.getElementById('homeFeaturedRow').innerHTML = featured.map(d => createDestCard(d, true)).join('');

  document.getElementById('homeCategoryGrid').innerHTML = CATEGORIES.map(c => `
    <button type="button" onclick="exploreCategory('${c.id}')" class="text-left bg-[#F2F1EB] hover:bg-[#AFC8AD]/35 border border-[#AFC8AD]/50 rounded-2xl p-4 transition card-lift group">
      <div class="w-9 h-9 rounded-xl bg-[#88AB8E]/20 text-[#1C3124] flex items-center justify-center mb-2.5 group-hover:bg-[#88AB8E] group-hover:text-white transition">
        <i data-lucide="${c.icon}" class="w-4 h-4"></i>
      </div>
      <div class="font-semibold text-sm text-[#1C3124]">${c.id}</div>
      <div class="text-[11px] text-[#526058] mt-0.5">${c.desc}</div>
    </button>
  `).join('');

  const trending = [...state.destinations].sort((a, b) => b.popularScore - a.popularScore).slice(0, 3);
  document.getElementById('homeTrendingGrid').innerHTML = trending.map(d => createDestCard(d, false)).join('');

  const unique = state.destinations.filter(d => d.isUnique);
  document.getElementById('homeUniqueGrid').innerHTML = unique.map(d => `
    <div onclick="openDetail('${d.id}')" class="cursor-pointer bg-[#F2F1EB] rounded-2xl p-4 border border-[#AFC8AD]/50 flex gap-3.5 items-center card-lift">
      <img src="${d.image}" alt="${d.name}" class="w-20 h-20 rounded-xl object-cover shrink-0" />
      <div>
        <span class="text-[10px] font-bold uppercase tracking-wide text-[#88AB8E]">${d.uniqueTag || 'Unik'}</span>
        <h3 class="font-editorial font-bold text-base text-[#1C3124] leading-snug">${d.name}</h3>
        <p class="text-xs text-[#526058] mt-0.5">${d.city}, ${d.province}</p>
      </div>
    </div>
  `).join('');

  renderTestimonials();
  lucide.createIcons();
}

function setHomeDaynState(anim, btnEl) {
  const img = document.getElementById('homeDaynImg');
  img.className = 'w-full h-full object-cover rounded-full dayn-anim-' + anim;
  document.querySelectorAll('.dayn-state-btn').forEach(b => {
    b.className = 'dayn-state-btn px-2.5 py-1 rounded-full text-[11px] font-medium bg-[#F2F1EB] text-[#1C3124] border border-[#AFC8AD]';
  });
  if (btnEl) btnEl.className = 'dayn-state-btn px-2.5 py-1 rounded-full text-[11px] font-medium bg-[#88AB8E] text-white';
}

// ==================== RENDER EXPLORE & DIRECTORY ====================
function setExploreMode(mode) {
  state.exploreMode = mode;
  document.getElementById('exploreDestinasiWrap').classList.toggle('hidden', mode !== 'destinasi');
  document.getElementById('exploreDirektoriWrap').classList.toggle('hidden', mode !== 'direktori');
  document.getElementById('subtab-destinasi').className = mode === 'destinasi'
    ? 'px-4 py-2 rounded-xl text-xs font-semibold bg-[#88AB8E] text-white transition'
    : 'px-4 py-2 rounded-xl text-xs font-semibold text-[#1C3124] transition';
  document.getElementById('subtab-direktori').className = mode === 'direktori'
    ? 'px-4 py-2 rounded-xl text-xs font-semibold bg-[#88AB8E] text-white transition'
    : 'px-4 py-2 rounded-xl text-xs font-semibold text-[#1C3124] transition';
  renderExplore();
}

function initExploreOptions() {
  const provs = [...new Set(state.destinations.map(d => d.province))];
  const provSel = document.getElementById('filterProvince');
  provSel.innerHTML = '<option value="all">Semua Provinsi</option>' + provs.map(p => `<option value="${p}">${p}</option>`).join('');
}

function renderExplore() {
  // City chips
  const cityBar = document.getElementById('cityChipBar');
  cityBar.innerHTML = `<button type="button" onclick="selectCityFilter('all')" class="shrink-0 px-4 py-2 rounded-full text-xs font-semibold transition ${state.selectedCity === 'all' ? 'bg-[#88AB8E] text-white' : 'bg-[#EEE7DA] text-[#1C3124]'}">Semua Kota</button>` +
    CITIES.map(c => `<button type="button" onclick="selectCityFilter('${c.slug}')" class="shrink-0 px-4 py-2 rounded-full text-xs font-semibold transition ${state.selectedCity === c.slug ? 'bg-[#88AB8E] text-white' : 'bg-[#EEE7DA] text-[#1C3124]'}">${c.name}</button>`).join('');

  // City Banner
  const cityObj = CITIES.find(c => c.slug === state.selectedCity);
  const banner = document.getElementById('cityInfoBanner');
  if (cityObj) {
    banner.classList.remove('hidden');
    document.getElementById('cityBannerProv').textContent = cityObj.province;
    document.getElementById('cityBannerTitle').textContent = cityObj.name;
    document.getElementById('cityBannerDesc').textContent = cityObj.desc;
  } else {
    banner.classList.add('hidden');
  }

  // Category pills
  const catBar = document.getElementById('exploreCategoryPills');
  catBar.innerHTML = `<button type="button" onclick="selectCatFilter('all')" class="shrink-0 px-3.5 py-1.5 rounded-full text-xs font-semibold ${state.selectedCategory === 'all' ? 'bg-[#1C3124] text-white' : 'bg-[#F2F1EB] text-[#1C3124] border border-[#AFC8AD]/60'}">Semua Kategori</button>` +
    CATEGORIES.map(c => `<button type="button" onclick="selectCatFilter('${c.id}')" class="shrink-0 px-3.5 py-1.5 rounded-full text-xs font-semibold ${state.selectedCategory === c.id ? 'bg-[#1C3124] text-white' : 'bg-[#F2F1EB] text-[#1C3124] border border-[#AFC8AD]/60'}">${c.id}</button>`).join('');

  // Filter Destinations
  const q = (document.getElementById('exploreSearchInput').value || '').toLowerCase();
  const prov = document.getElementById('filterProvince').value;
  const budget = document.getElementById('filterBudget').value;
  const tType = document.getElementById('filterTravelType').value;
  const bTime = document.getElementById('filterBestTime').value;
  const sort = document.getElementById('filterSort').value;

  let list = state.destinations.filter(d => {
    if (state.selectedCity !== 'all' && d.city !== state.selectedCity) return false;
    if (state.selectedCategory !== 'all' && !d.categories.includes(state.selectedCategory)) return false;
    if (prov !== 'all' && d.province !== prov) return false;
    if (tType !== 'all' && !d.travelTypes.includes(tType)) return false;
    if (bTime !== 'all' && (!d.bestTimes[bTime] || d.bestTimes[bTime].label === 'Tutup')) return false;
    if (budget === 'free_low' && d.ticketPrice > 25000) return false;
    if (budget === 'mid' && (d.ticketPrice <= 25000 || d.ticketPrice > 75000)) return false;
    if (budget === 'high' && d.ticketPrice <= 75000) return false;
    if (q && !(d.name.toLowerCase().includes(q) || d.city.toLowerCase().includes(q) || d.province.toLowerCase().includes(q) || d.shortDesc.toLowerCase().includes(q))) return false;
    return true;
  });

  if (sort === 'popular') list.sort((a, b) => b.popularScore - a.popularScore);
  if (sort === 'az') list.sort((a, b) => a.name.localeCompare(b.name));
  if (sort === 'budget_asc') list.sort((a, b) => a.ticketPrice - b.ticketPrice);

  document.getElementById('exploreCountLabel').textContent = `Menampilkan ${list.length} destinasi terkurasi`;
  const grid = document.getElementById('exploreGrid');
  grid.innerHTML = list.length ? list.map(d => createDestCard(d, false)).join('') : `
    <div class="col-span-full bg-[#EEE7DA] rounded-2xl p-8 text-center">
      <p class="font-editorial text-lg font-bold text-[#1C3124]">Tidak ada destinasi yang cocok dengan filter ini.</p>
      <p class="text-xs text-[#526058] mt-1">Coba ubah kata kunci atau reset filter untuk melihat seluruh pilihan.</p>
      <button type="button" onclick="resetExploreFilters()" class="mt-4 px-4 py-2 rounded-xl bg-[#88AB8E] text-white text-xs font-semibold">Reset Filter</button>
    </div>
  `;

  // Directory
  renderDirectory();
  lucide.createIcons();
}

function selectCityFilter(slug) { state.selectedCity = slug; renderExplore(); }
function selectCatFilter(cat) { state.selectedCategory = cat; renderExplore(); }
function resetExploreFilters() {
  state.selectedCity = 'all';
  state.selectedCategory = 'all';
  document.getElementById('exploreSearchInput').value = '';
  document.getElementById('filterProvince').value = 'all';
  document.getElementById('filterBudget').value = 'all';
  document.getElementById('filterTravelType').value = 'all';
  document.getElementById('filterBestTime').value = 'all';
  renderExplore();
}

function openCityPlanner() {
  if (state.selectedCity !== 'all') {
    const sel = document.getElementById('planCity');
    if ([...sel.options].some(o => o.value === state.selectedCity)) sel.value = state.selectedCity;
  }
  navigateTo('planner');
  generateItinerary();
}

function setDirectoryFilter(type, btn) {
  state.directoryFilter = type;
  document.querySelectorAll('.dir-filter-btn').forEach(b => {
    b.className = 'dir-filter-btn px-4 py-2 rounded-full text-xs font-semibold bg-[#EEE7DA] text-[#1C3124]';
  });
  if (btn) btn.className = 'dir-filter-btn px-4 py-2 rounded-full text-xs font-semibold bg-[#88AB8E] text-white';
  renderDirectory();
}

function renderDirectory() {
  const items = DIRECTORY_LISTINGS.filter(i => state.directoryFilter === 'all' || i.type === state.directoryFilter);
  document.getElementById('directoryGrid').innerHTML = items.map(item => `
    <div class="bg-[#F2F1EB] rounded-2xl p-5 border border-[#AFC8AD]/60 flex flex-col justify-between gap-3">
      <div>
        <div class="flex items-center justify-between gap-2">
          <span class="px-2.5 py-0.5 rounded-full bg-[#EEE7DA] text-[#1C3124] text-[11px] font-semibold">${item.type} • ${item.city}</span>
          ${item.isSponsored
            ? '<span class="px-2.5 py-0.5 rounded-full bg-[#AFC8AD]/50 text-[#1C3124] text-[10px] font-bold">Sponsored</span>'
            : '<span class="px-2.5 py-0.5 rounded-full bg-[#88AB8E]/20 text-[#1C3124] text-[10px] font-bold">Terverifikasi</span>'}
        </div>
        <h3 class="font-editorial text-lg font-bold text-[#1C3124] mt-2">${item.name}</h3>
        <p class="text-xs text-[#526058] mt-1 leading-relaxed">${item.desc}</p>
        <p class="text-xs font-semibold text-[#1C3124] mt-2">Kisaran: ${item.price}</p>
      </div>
      <div class="flex flex-wrap gap-2 pt-2 border-t border-[#EEE7DA]">
        <a href="${item.mapUrl}" target="_blank" rel="noopener noreferrer" class="px-3 py-1.5 rounded-xl bg-[#88AB8E] text-white text-xs font-semibold hover:bg-[#76997c] transition inline-flex items-center gap-1">
          <i data-lucide="map-pin" class="w-3.5 h-3.5"></i> Google Maps
        </a>
        <a href="${item.officialUrl}" target="_blank" rel="noopener noreferrer" class="px-3 py-1.5 rounded-xl bg-[#EEE7DA] text-[#1C3124] text-xs font-semibold hover:bg-[#AFC8AD]/40 transition inline-flex items-center gap-1">
          <i data-lucide="external-link" class="w-3.5 h-3.5"></i> Sumber / Situs
        </a>
      </div>
    </div>
  `).join('');
}

// ==================== DETAILED DESTINATION PAGE ====================
function openDetail(id) {
  const d = state.destinations.find(x => x.id === id);
  if (!d) return;
  stopVideoGuide();
  const isSaved = state.savedIds.includes(d.id);
  const isPremium = hasPremiumAccess(d.city);

  const bestTimeCards = ['Pagi', 'Siang', 'Sore', 'Malam'].map(slot => {
    const info = d.bestTimes[slot] || { label: 'Informasi belum tersedia', reason: 'Belum ada catatan khusus.' };
    const highlight = info.label.includes('Terbaik') ? 'border-[#88AB8E] bg-[#88AB8E]/15' : 'border-[#AFC8AD]/50 bg-[#EEE7DA]/60';
    return `
      <div class="rounded-2xl p-3.5 border ${highlight}">
        <div class="flex items-center justify-between">
          <span class="font-bold text-xs text-[#1C3124]">${slot}</span>
          <span class="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#F2F1EB] text-[#1C3124]">${info.label}</span>
        </div>
        <p class="text-xs text-[#526058] mt-1.5 leading-relaxed">${info.reason}</p>
      </div>
    `;
  }).join('');

  document.getElementById('detailContent').innerHTML = `
    <div class="relative h-64 sm:h-80 bg-[#1C3124]">
      <img src="${d.image}" alt="${d.name}" class="w-full h-full object-cover" />
      <div class="absolute inset-0 bg-gradient-to-t from-[#1C3124]/90 via-transparent to-[#1C3124]/30"></div>
      <button type="button" onclick="closeDetail()" class="absolute top-4 right-4 w-10 h-10 rounded-full bg-[#F2F1EB]/90 text-[#1C3124] flex items-center justify-center shadow hover:scale-105 transition">
        <i data-lucide="x" class="w-5 h-5"></i>
      </button>
      <div class="absolute bottom-5 left-6 right-6 text-[#F2F1EB]">
        <div class="flex flex-wrap gap-1.5 mb-2">
          ${d.categories.map(c => `<span class="px-2.5 py-0.5 rounded-full bg-[#88AB8E] text-white text-[11px] font-semibold">${c}</span>`).join('')}
        </div>
        <h2 class="font-editorial text-2xl sm:text-4xl font-bold">${d.name}</h2>
        <p class="text-xs sm:text-sm text-[#EEE7DA] mt-1 flex items-center gap-1.5">
          <i data-lucide="map-pin" class="w-4 h-4"></i> ${d.address}
        </p>
      </div>
    </div>

    <div class="p-6 sm:p-8 space-y-7">
      <!-- Action & Verification Bar -->
      <div class="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#AFC8AD]/40">
        <div class="flex flex-wrap items-center gap-2 text-xs text-[#526058]">
          <span class="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#88AB8E]/20 text-[#1C3124] font-semibold">
            <i data-lucide="shield-check" class="w-3.5 h-3.5 text-[#88AB8E]"></i> ${d.verificationStatus}
          </span>
          <span>Terakhir diperiksa: <strong>${d.lastVerifiedAt}</strong></span>
          <a href="${d.sourceUrl}" target="_blank" rel="noopener noreferrer" class="underline text-[#88AB8E]">Sumber: ${d.sourceName}</a>
        </div>
        <div class="flex flex-wrap gap-2">
          <button type="button" onclick="toggleSave('${d.id}'); openDetail('${d.id}')" class="px-3.5 py-2 rounded-xl border border-[#88AB8E] text-xs font-semibold ${isSaved ? 'bg-[#88AB8E] text-white' : 'bg-[#F2F1EB] text-[#1C3124]'}">
            ${isSaved ? 'Tersimpan ✓' : 'Simpan'}
          </button>
          <button type="button" onclick="addDestToPlanner('${d.id}')" class="px-3.5 py-2 rounded-xl bg-[#88AB8E] text-white text-xs font-semibold hover:bg-[#76997c]">
            + Tambah ke Perjalanan
          </button>
          <button type="button" onclick="closeDetail(); openDaynWithPrompt('Ceritakan tips dan rute ke ${d.name}')" class="px-3.5 py-2 rounded-xl bg-[#EEE7DA] text-[#1C3124] text-xs font-semibold">
            Tanya Dayn AI
          </button>
        </div>
      </div>

      <!-- Quota Status & External Fallback Bar -->
      <div class="rounded-2xl p-4 border ${state.fullOverrides[d.id] || state.simulateFull ? 'bg-amber-50 border-amber-300' : 'bg-[#EEE7DA]/80 border-[#AFC8AD]/50'} flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div class="flex items-start gap-2.5">
          <span class="px-2.5 py-1 rounded-full text-[11px] font-bold shrink-0 ${state.fullOverrides[d.id] || state.simulateFull ? 'bg-red-600 text-white' : 'bg-[#88AB8E] text-white'}">
            ${state.fullOverrides[d.id] || state.simulateFull ? 'Kuota Penuh' : 'Tersedia'}
          </span>
          <div class="text-xs text-[#2C3531]">
            <strong>${state.fullOverrides[d.id] || state.simulateFull ? 'Slot kunjungan atau transportasi utama sedang penuh.' : 'Kuota kunjungan & akses transportasi tersedia.'}</strong>
            <span class="block text-[#526058]">Jika jadwal penuh, cek tiket &amp; akomodasi alternatif di Tiket.com, Traveloka, atau Trip.com.</span>
          </div>
        </div>
        <div class="flex flex-wrap items-center gap-2 shrink-0">
          <button type="button" onclick="toggleDestFullStatus('${d.id}')" class="px-3 py-1.5 rounded-xl bg-[#F2F1EB] border border-[#AFC8AD] text-[11px] font-semibold text-[#1C3124] hover:bg-[#AFC8AD]/30 transition">
            ${state.fullOverrides[d.id] ? 'Set Tersedia' : 'Simulasikan Penuh'}
          </button>
          <button type="button" onclick="openFallbackModal({ name: '${d.name.replace(/'/g, "\\'")}', city: '${d.city.replace(/'/g, "\\'")}', province: '${d.province.replace(/'/g, "\\'")}', type: 'both', reason: 'Alternatif booking destinasi & transportasi bila slot utama penuh' })" class="px-3.5 py-1.5 rounded-xl bg-[#1C3124] text-[#F2F1EB] text-[11px] font-semibold hover:bg-[#2C3531] transition inline-flex items-center gap-1">
            <i data-lucide="external-link" class="w-3.5 h-3.5"></i> Cek Tiket.com / Traveloka
          </button>
        </div>
      </div>

      <!-- Key Facts Grid -->
      <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div class="bg-[#EEE7DA] rounded-2xl p-4">
          <div class="text-[11px] font-semibold uppercase text-[#526058]">Harga Tiket Masuk</div>
          <div class="text-sm font-bold text-[#1C3124] mt-1">${d.priceDisplay}</div>
        </div>
        <div class="bg-[#EEE7DA] rounded-2xl p-4">
          <div class="text-[11px] font-semibold uppercase text-[#526058]">Jam Operasional</div>
          <div class="text-sm font-bold text-[#1C3124] mt-1">${d.hours}</div>
        </div>
        <div class="bg-[#EEE7DA] rounded-2xl p-4">
          <div class="text-[11px] font-semibold uppercase text-[#526058]">Estimasi Durasi</div>
          <div class="text-sm font-bold text-[#1C3124] mt-1">${d.durationText}</div>
        </div>
      </div>

      <!-- Overview & History -->
      <div class="space-y-3">
        <h3 class="font-editorial text-xl font-bold text-[#1C3124]">Tentang & Latar Budaya</h3>
        <p class="text-sm text-[#2C3531] leading-relaxed">${d.shortDesc} ${d.historyBasic}</p>
        ${isPremium ? `
          <div class="p-4 rounded-2xl bg-[#88AB8E]/15 border border-[#88AB8E]/40 text-sm text-[#1C3124] leading-relaxed">
            <div class="text-xs font-bold uppercase text-[#88AB8E] mb-1">Cerita Mendalam (Premium Terbuka)</div>
            ${d.historyPremium}
          </div>
        ` : `
          <div class="p-4 rounded-2xl bg-[#EEE7DA] border border-[#AFC8AD] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div class="text-xs font-bold text-[#1C3124]">Buka Sejarah & Storytelling Lengkap (Premium)</div>
              <p class="text-xs text-[#526058] mt-0.5">Dapatkan penjelasan arsitektur, legenda lokal, dan panduan audio penuh.</p>
            </div>
            <button type="button" onclick="openPremiumModal()" class="px-4 py-2 rounded-xl bg-[#88AB8E] text-white text-xs font-semibold shrink-0">Upgrade Premium</button>
          </div>
        `}
      </div>

      <!-- Multimedia Guide Player -->
      <div class="bg-[#1C3124] text-[#F2F1EB] rounded-2xl p-5 space-y-3">
        <div class="flex items-center justify-between gap-2">
          <div>
            <span class="text-[10px] uppercase tracking-wider text-[#AFC8AD] font-bold">Panduan Multimedia & Voice-Over</span>
            <h4 class="font-editorial text-lg font-bold">${d.video.title}</h4>
          </div>
          <span class="text-xs px-2.5 py-1 rounded-full bg-white/10">${isPremium ? 'Full Video' : 'Preview Gratis'} • ${d.video.duration}</span>
        </div>
        <div class="relative rounded-xl overflow-hidden h-44 bg-black/40 flex items-center justify-center">
          <img src="${d.image}" alt="${d.video.title}" class="absolute inset-0 w-full h-full object-cover opacity-55" />
          <div id="videoSubtitleBox" class="relative z-10 max-w-lg mx-4 text-center px-4 py-2 rounded-xl bg-[#1C3124]/85 text-xs sm:text-sm text-[#F2F1EB]">
            ${d.video.subtitles[0]}
          </div>
        </div>
        <div class="flex items-center gap-3">
          <button type="button" onclick="toggleVideoGuide('${d.id}')" id="videoPlayBtn" class="px-4 py-2 rounded-xl bg-[#88AB8E] hover:bg-[#76997c] text-white text-xs font-semibold flex items-center gap-1.5">
            <i data-lucide="play" class="w-4 h-4"></i> <span>Putar Narasi</span>
          </button>
          <div class="flex-1 h-2 bg-white/20 rounded-full overflow-hidden">
            <div id="videoProgressBar" class="h-full bg-[#AFC8AD] w-0 transition-all"></div>
          </div>
          <button type="button" onclick="toggleSubtitles()" class="text-xs px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20">CC</button>
        </div>
      </div>

      <!-- Best Time to Visit -->
      <div>
        <h3 class="font-editorial text-xl font-bold text-[#1C3124] mb-3">Waktu Terbaik Berkunjung</h3>
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">${bestTimeCards}</div>
      </div>

      <!-- Attractions, Facilities, Tips & Local Etiquette -->
      <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div class="bg-[#EEE7DA]/70 rounded-2xl p-4 space-y-2">
          <h4 class="font-bold text-sm text-[#1C3124]">Daya Tarik & Fasilitas</h4>
          <div class="flex flex-wrap gap-1.5">
            ${d.attractions.map(a => `<span class="px-2.5 py-1 rounded-full bg-[#F2F1EB] text-xs text-[#1C3124]">${a}</span>`).join('')}
          </div>
          <p class="text-xs text-[#526058] pt-1"><strong>Fasilitas:</strong> ${d.facilities.join(', ')}</p>
        </div>
        <div class="bg-[#EEE7DA]/70 rounded-2xl p-4 space-y-2">
          <h4 class="font-bold text-sm text-[#1C3124]">Etika Lokal & Tips Penting</h4>
          <p class="text-xs text-[#2C3531]"><strong>Aturan & Etika:</strong> ${d.etiquette}</p>
          <ul class="list-disc pl-4 text-xs text-[#526058] space-y-1">
            ${d.tips.map(t => `<li>${t}</li>`).join('')}
          </ul>
        </div>
      </div>

      <!-- Nearby Places & Route -->
      <div>
        <h3 class="font-editorial text-xl font-bold text-[#1C3124] mb-3">Tempat Penting Terdekat & Rute</h3>
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-4">
          ${d.nearby.map(n => `
            <div class="bg-[#EEE7DA]/60 rounded-xl p-3.5 border border-[#AFC8AD]/40 flex items-start justify-between gap-3">
              <div>
                <span class="text-[10px] font-bold uppercase text-[#88AB8E]">${n.type} • ${n.dist}</span>
                <div class="font-semibold text-sm text-[#1C3124]">${n.name}</div>
                <div class="text-xs text-[#526058]">${n.address}</div>
                <div class="text-xs font-medium text-[#1C3124] mt-1">${n.price}</div>
              </div>
              <a href="${n.mapUrl}" target="_blank" rel="noopener noreferrer" class="px-2.5 py-1.5 rounded-lg bg-[#F2F1EB] text-xs font-semibold text-[#1C3124] border border-[#AFC8AD] shrink-0">Peta</a>
            </div>
          `).join('')}
        </div>

        <div class="bg-[#EEE7DA] rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div class="text-xs text-[#2C3531]">
            <strong>Informasi Rute:</strong> Jarak & waktu tempuh real-time mengikuti kondisi lalu lintas di Google Maps (PIGI tidak mengarang waktu tempuh).
          </div>
          <a href="https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(d.name + ' ' + d.city)}" target="_blank" rel="noopener noreferrer" class="px-4 py-2 rounded-xl bg-[#88AB8E] text-white text-xs font-semibold shrink-0 inline-flex items-center gap-1.5">
            <i data-lucide="navigation" class="w-3.5 h-3.5"></i> Buka Rute di Google Maps
          </a>
        </div>
      </div>

      <!-- Report Error -->
      <div class="pt-2 flex justify-end">
        <button type="button" onclick="openReportModal('${d.id}')" class="text-xs text-[#526058] hover:text-[#1C3124] underline">
          Ada harga atau jam buka yang berubah? Laporkan informasi keliru
        </button>
      </div>
    </div>
  `;
  document.getElementById('detailModal').classList.remove('hidden');
  lucide.createIcons();
}

function closeDetail() {
  stopVideoGuide();
  document.getElementById('detailModal').classList.add('hidden');
}

function toggleVideoGuide(id) {
  const d = state.destinations.find(x => x.id === id);
  if (!d) return;
  if (state.videoPlaying) {
    stopVideoGuide();
    return;
  }
  state.videoPlaying = true;
  const btn = document.getElementById('videoPlayBtn');
  if (btn) btn.innerHTML = '<i data-lucide="pause" class="w-4 h-4"></i> <span>Jeda Narasi</span>';
  lucide.createIcons();

  if ('speechSynthesis' in window) {
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(d.video.subtitles.join(' '));
    utter.lang = 'id-ID';
    utter.rate = 0.96;
    window.speechSynthesis.speak(utter);
  }

  state.videoInterval = setInterval(() => {
    state.videoProgress = (state.videoProgress + 10) % 110;
    const bar = document.getElementById('videoProgressBar');
    if (bar) bar.style.width = Math.min(state.videoProgress, 100) + '%';
    const subBox = document.getElementById('videoSubtitleBox');
    if (subBox && state.showSubtitles) {
      const sIdx = Math.floor((state.videoProgress / 100) * d.video.subtitles.length) % d.video.subtitles.length;
      subBox.textContent = d.video.subtitles[sIdx];
    }
    if (state.videoProgress >= 100) stopVideoGuide();
  }, 900);
}

function stopVideoGuide() {
  state.videoPlaying = false;
  clearInterval(state.videoInterval);
  if ('speechSynthesis' in window) window.speechSynthesis.cancel();
  const btn = document.getElementById('videoPlayBtn');
  if (btn) {
    btn.innerHTML = '<i data-lucide="play" class="w-4 h-4"></i> <span>Putar Narasi</span>';
    lucide.createIcons();
  }
}

function toggleSubtitles() {
  state.showSubtitles = !state.showSubtitles;
  const box = document.getElementById('videoSubtitleBox');
  if (box) box.classList.toggle('hidden', !state.showSubtitles);
}

// ==================== DAYN AI AGENT (INTERACTIVE MULTI-STEP) ====================
function openDaynChat() {
  document.getElementById('daynModal').classList.remove('hidden');
  renderDaynMessages();
  lucide.createIcons();
}

function closeDaynChat() {
  document.getElementById('daynModal').classList.add('hidden');
}

function openDaynWithPrompt(prompt) {
  openDaynChat();
  sendDaynMessage(prompt);
}

function setDaynChatAnim(anim, label) {
  const av = document.getElementById('daynChatAvatar');
  const lb = document.getElementById('daynStateLabel');
  if (av) av.className = 'w-full h-full object-cover rounded-full dayn-anim-' + anim;
  if (lb) lb.textContent = label;
}

function handleDaynSubmit(e) {
  e.preventDefault();
  const inp = document.getElementById('daynInput');
  const val = inp.value.trim();
  if (!val) return;
  inp.value = '';
  sendDaynMessage(val);
}

function sendDaynMessage(text) {
  state.daynMessages.push({ role: 'user', text });
  const steps = buildAgentSteps(text);
  const thinkingId = 'agent-think-' + Date.now();
  state.daynMessages.push({ role: 'agent_trace', id: thinkingId, steps, doneCount: 1 });
  renderDaynMessages();
  setDaynChatAnim('thinking', 'Menganalisis...');

  setTimeout(() => {
    const t = state.daynMessages.find(m => m.id === thinkingId);
    if (t) t.doneCount = 2;
    renderDaynMessages();
  }, 380);

  setTimeout(() => {
    const t = state.daynMessages.find(m => m.id === thinkingId);
    if (t) t.doneCount = steps.length;
    renderDaynMessages();
  }, 780);

  setTimeout(() => {
    state.daynMessages = state.daynMessages.filter(m => m.id !== thinkingId);
    const reply = generateDaynAgentReply(text);
    state.daynMessages.push({
      role: 'bot',
      text: reply.text,
      stepsUsed: steps,
      cards: reply.cards || [],
      links: reply.links || []
    });
    setDaynChatAnim('speaking', 'Berbicara');
    renderDaynMessages();
    setTimeout(() => setDaynChatAnim('happy', 'Siap Bantu'), 1800);
  }, 1150);
}

function buildAgentSteps(q) {
  const low = q.toLowerCase();
  const steps = ['Memahami intent & preferensi traveler'];
  steps.push('Memindai 124 destinasi & 38 provinsi Nusantara');
  if (low.includes('rute') || low.includes('transport') || low.includes('bandara') || low.includes('pesawat') || low.includes('kereta') || low.includes('kapal')) {
    steps.push('Mengecek kode bandara & konektivitas darat/laut');
  }
  if (low.includes('penuh') || low.includes('habis') || low.includes('sold out') || low.includes('alternatif') || low.includes('tiket.com') || low.includes('traveloka')) {
    steps.push('Menjalankan fallback mitra (Tiket.com / Traveloka) & destinasi terdekat');
  } else if (low.includes('itinerary') || low.includes('hari') || low.includes('rencana')) {
    steps.push('Menyusun jadwal harian & estimasi biaya perjalanan');
  } else {
    steps.push('Menyiapkan rekomendasi & aksi peta interaktif');
  }
  return steps;
}

function costLabel(tier) {
  return ['Gratis', 'Hemat (<Rp50rb)', 'Menengah (Rp50rb–200rb)', 'Premium (>Rp200rb)'][tier] || 'Bervariasi';
}

function generateDaynAgentReply(q) {
  const low = q.toLowerCase();

  const matchedDest = ALL_NUSANTARA_DESTINATIONS.find(d =>
    low.includes(d.destinasi.toLowerCase()) ||
    low.includes(d.kab_kota.toLowerCase()) ||
    low.includes(d.ibu_kota.toLowerCase()) ||
    low.includes(d.provinsi.toLowerCase()) ||
    (d.bandara && low.includes(d.bandara.toLowerCase()))
  );

  if (matchedDest) {
    state.daynContext.lastProvince = matchedDest.provinsi;
    state.daynContext.lastDest = matchedDest;
  }

  let catFilter = null;
  if (low.includes('pantai') || low.includes('laut') || low.includes('snorkeling') || low.includes('beach')) catFilter = 'beach';
  else if (low.includes('alam') || low.includes('gunung') || low.includes('danau') || low.includes('air terjun') || low.includes('nature')) catFilter = 'nature';
  else if (low.includes('sejarah') || low.includes('budaya') || low.includes('keraton') || low.includes('heritage')) catFilter = 'heritage';
  else if (low.includes('candi') || low.includes('pura') || low.includes('temple')) catFilter = 'temple';
  else if (low.includes('belanja') || low.includes('pasar') || low.includes('shopping')) catFilter = 'shopping';

  let regionFilter = null;
  if (low.includes('sumatra') || low.includes('sumatera')) regionFilter = 'Sumatra';
  else if (low.includes('jawa')) regionFilter = 'Jawa';
  else if (low.includes('bali') || low.includes('nusa tenggara') || low.includes('lombok') || low.includes('ntt') || low.includes('ntb')) regionFilter = 'Bali & Nusa Tenggara';
  else if (low.includes('kalimantan')) regionFilter = 'Kalimantan';
  else if (low.includes('sulawesi')) regionFilter = 'Sulawesi';
  else if (low.includes('maluku') || low.includes('papua') || low.includes('timur')) regionFilter = 'Maluku & Papua';

  // 1. Intent: Full capacity / Fallback
  if (low.includes('penuh') || low.includes('habis') || low.includes('sold out') || low.includes('alternatif') || low.includes('tiket.com') || low.includes('traveloka')) {
    const target = matchedDest || state.daynContext.lastDest || ALL_NUSANTARA_DESTINATIONS.find(d => d.destinasi.includes('Pulau Padar')) || ALL_NUSANTARA_DESTINATIONS[0];
    const nearest = findNearestNusantara(target, 3);
    const altNames = nearest.map(n => `${n.destinasi} (${n.kab_kota})`).join(', ');
    return {
      text: `Tenang! Kalau kuota di <strong>${target.destinasi}</strong> (${target.provinsi}) atau transportasi via bandara <strong>${target.bandara}</strong> sedang penuh, aku sudah siapkan 2 jalur cadangan:<br><br>1. <strong>Platform Mitra Resmi:</strong> Cek kuota real-time tiket/pesawat/hotel di <strong>Tiket.com</strong>, <strong>Traveloka</strong>, atau <strong>Trip.com</strong>.<br>2. <strong>Destinasi Terdekat Tersedia:</strong> ${altNames}.`,
      cards: nearest.map(n => ({ title: n.destinasi, sub: `${n.kab_kota}, ${n.provinsi} • ${costLabel(n.tingkat_biaya)}`, nusId: n.id })),
      links: [
        { action: 'fallback', name: target.destinasi, city: target.kab_kota, province: target.provinsi, label: 'Buka Opsi Tiket.com & Traveloka' },
        { action: 'map_focus', nusId: target.id, label: 'Lihat Alternatif di Peta' }
      ]
    };
  }

  // 2. Intent: Transport & Route
  if (low.includes('rute') || low.includes('transport') || low.includes('bandara') || low.includes('pesawat') || low.includes('kereta') || low.includes('kapal')) {
    const target = matchedDest || state.daynContext.lastDest || ALL_NUSANTARA_DESTINATIONS.find(d => d.provinsi === 'Sumatera Utara');
    const transInfo = getTransportInfoForProvince(target.provinsi, target.bandara);
    return {
      text: `Untuk menuju <strong>${target.destinasi}</strong> (${target.kab_kota}, ${target.provinsi}):<br>• <strong>Gerbang Udara:</strong> Bandara <strong>${target.bandara}</strong> (${target.ibu_kota})<br>• <strong>Opsi Transportasi:</strong> ${transInfo.modes.map(m => m.name).join(', ')}<br>• <strong>Estimasi Akses:</strong> ${transInfo.summary}`,
      links: [
        { action: 'map_focus', nusId: target.id, label: `Buka Rute ${target.bandara} di Peta` },
        { action: 'fallback', name: `${target.destinasi} (${target.bandara})`, city: target.ibu_kota, province: target.provinsi, label: 'Cek Tiket di Tiket.com / Traveloka' }
      ]
    };
  }

  // 3. Intent: Itinerary
  if (low.includes('itinerary') || low.includes('3 hari') || low.includes('jadwal') || low.includes('rencana')) {
    const prov = matchedDest ? matchedDest.provinsi : (regionFilter ? ALL_NUSANTARA_DESTINATIONS.find(d => REGION_MAP[d.provinsi] === regionFilter)?.provinsi : (state.daynContext.lastProvince || 'Bali'));
    const provDests = ALL_NUSANTARA_DESTINATIONS.filter(d => d.provinsi === prov);
    const h1 = provDests[0] || ALL_NUSANTARA_DESTINATIONS[0];
    const h2 = provDests[1] || h1;
    const h3 = provDests[2] || h1;
    const guideMatch = state.destinations.find(g => g.province.toLowerCase() === prov.toLowerCase());
    const links = [
      { action: 'map_focus', nusId: h1.id, label: `Plot ${prov} di Peta` },
      { action: 'planner', label: 'Buka Smart Planner' }
    ];
    if (guideMatch) links.unshift({ id: guideMatch.id, label: `Panduan ${guideMatch.name}` });
    return {
      text: `Siap! Ini draf <strong>Itinerary 3 Hari di ${prov}</strong> (Akses Bandara <strong>${h1.bandara}</strong>):<br>• <strong>Hari 1:</strong> ${h1.destinasi} (${h1.kab_kota}) — ${h1.deskripsi}<br>• <strong>Hari 2:</strong> ${h2.destinasi} (${h2.kab_kota}) — ${h2.deskripsi}<br>• <strong>Hari 3:</strong> ${h3.destinasi} (${h3.kab_kota}) — ${h3.deskripsi}`,
      cards: [h1, h2, h3].map(n => ({ title: n.destinasi, sub: `${n.kab_kota} • ${costLabel(n.tingkat_biaya)}`, nusId: n.id })),
      links
    };
  }

  // 4. Intent: Budget
  if (low.includes('1 juta') || low.includes('budget') || low.includes('hemat') || low.includes('murah') || low.includes('gratis')) {
    const cheap = ALL_NUSANTARA_DESTINATIONS.filter(d => d.tingkat_biaya <= 1 && (!regionFilter || REGION_MAP[d.provinsi] === regionFilter)).slice(0, 3);
    return {
      text: `Dengan budget hemat (sekitar Rp1 jutaan), kamu bisa pilih destinasi dengan tingkat biaya <strong>Gratis hingga Hemat</strong> di Nusantara! Contohnya di Yogyakarta (KRL Rp8.000 & Taman Sari Rp15.000) atau 3 rekomendasi hemat berikut:`,
      cards: cheap.map(n => ({ title: n.destinasi, sub: `${n.provinsi} (${n.bandara}) • ${costLabel(n.tingkat_biaya)}`, nusId: n.id })),
      links: [
        { id: 'taman-sari', label: 'Panduan Taman Sari' },
        { action: 'map_focus', nusId: cheap[0].id, label: 'Lihat di Peta Nusantara' }
      ]
    };
  }

  // 5. Intent: Region / Category / Province
  if (matchedDest || regionFilter || catFilter) {
    let pool = ALL_NUSANTARA_DESTINATIONS;
    if (matchedDest) {
      pool = ALL_NUSANTARA_DESTINATIONS.filter(d => d.provinsi === matchedDest.provinsi);
    } else {
      if (regionFilter) pool = pool.filter(d => REGION_MAP[d.provinsi] === regionFilter);
      if (catFilter) pool = pool.filter(d => d.kategori === catFilter);
    }
    const picks = pool.slice(0, 3);
    if (picks.length) {
      const lead = picks[0];
      const guideMatch = state.destinations.find(g => g.province.toLowerCase() === lead.provinsi.toLowerCase() || lead.destinasi.toLowerCase().includes(g.name.toLowerCase()));
      const links = [
        { action: 'map_focus', nusId: lead.id, label: `Tampilkan ${lead.provinsi} di Peta` },
        { action: 'fallback', name: lead.destinasi, city: lead.kab_kota, province: lead.provinsi, label: 'Cek Tiket / Alternatif' }
      ];
      if (guideMatch) links.unshift({ id: guideMatch.id, label: `Buka ${guideMatch.name}` });
      return {
        text: `Aku menemukan <strong>${pool.length} destinasi</strong> yang cocok${matchedDest ? ` di <strong>${matchedDest.provinsi}</strong> (Bandara <strong>${lead.bandara}</strong>)` : ''}. Berikut pilihan terbaiknya:`,
        cards: picks.map(n => ({ title: n.destinasi, sub: `${n.kab_kota}, ${n.provinsi} • ${costLabel(n.tingkat_biaya)}`, nusId: n.id })),
        links
      };
    }
  }

  if (low.includes('hidden gem')) {
    return {
      text: 'Untuk Hidden Gems yang tenang dan penuh cerita, coba Kampung Wisata Taman Sari (Yogyakarta), Pink Beach (TN Komodo), atau Danau Kakaban (Kalimantan Timur)!',
      links: [{ id: 'taman-sari', label: 'Taman Sari' }, { id: 'pink-beach-komodo', label: 'Pink Beach' }, { action: 'map_focus', nusId: 'nus-75', label: 'Lihat Kakaban di Peta' }]
    };
  }
  if (low.includes('hotel') || low.includes('penginapan')) {
    return {
      text: 'Di Yogyakarta ada Griya Suryo Wijilan (±Rp301.680/malam) atau Hotel Neo Malioboro. Kalau penginapan lokal penuh, kamu bisa langsung cek alternatifnya di Traveloka, Tiket.com, atau Trip.com!',
      links: [
        { action: 'direktori', label: 'Lihat Direktori Akomodasi' },
        { action: 'fallback', name: 'Akomodasi Wisata', city: 'Indonesia', province: 'Nusantara', label: 'Cek Hotel di Traveloka / Tiket.com' }
      ]
    };
  }

  return {
    text: 'Aku Dayn, AI Travel Agent PIGI! Sekarang aku terhubung ke <strong>124 destinasi di 38 provinsi</strong> lengkap dengan kode bandara, rute transportasi, dan fallback otomatis ke Tiket.com/Traveloka kalau penuh. Mau cari wisata di provinsi mana, cek rute, atau susun itinerary?',
    links: [
      { action: 'map_focus', nusId: 'nus-63', label: 'Jelajahi Peta 38 Provinsi' },
      { id: 'pulau-padar', label: 'Panduan Pulau Padar' }
    ]
  };
}

function renderDaynMessages() {
  const box = document.getElementById('daynMessages');
  box.innerHTML = state.daynMessages.map(m => {
    if (m.role === 'user') {
      return `<div class="flex justify-end"><div class="max-w-[82%] bg-[#88AB8E] text-white text-xs sm:text-sm px-4 py-2.5 rounded-2xl rounded-br-sm">${m.text}</div></div>`;
    }
    if (m.role === 'agent_trace') {
      const stepRows = m.steps.map((s, idx) => {
        const done = idx < m.doneCount;
        return `<div class="flex items-center gap-2 text-[11px] ${done ? 'text-[#1C3124] font-medium' : 'text-[#526058] agent-step-active'}">
          <span>${done ? '✅' : '⏳'}</span><span>${s}</span>
        </div>`;
      }).join('');
      return `<div class="max-w-[88%] bg-[#EEE7DA] border border-[#AFC8AD]/70 rounded-2xl rounded-bl-sm p-3 space-y-1.5">${stepRows}</div>`;
    }
    const traceBadge = m.stepsUsed ? `<div class="text-[10px] text-[#526058] mb-1.5 flex items-center gap-1"><i data-lucide="cpu" class="w-3 h-3 text-[#88AB8E]"></i> ${m.stepsUsed.length} langkah agent selesai</div>` : '';
    const cardsHtml = (m.cards && m.cards.length) ? `
      <div class="mt-2 space-y-1.5">
        ${m.cards.map(c => `
          <button type="button" onclick="closeDaynChat(); focusNusantaraOnMap('${c.nusId}')" class="w-full text-left p-2.5 rounded-xl bg-[#F2F1EB] hover:bg-[#AFC8AD]/30 border border-[#AFC8AD]/60 transition flex items-center justify-between gap-2">
            <div>
              <div class="text-xs font-bold text-[#1C3124]">${c.title}</div>
              <div class="text-[10px] text-[#526058]">${c.sub}</div>
            </div>
            <span class="text-[10px] font-semibold text-[#88AB8E] shrink-0">Peta →</span>
          </button>
        `).join('')}
      </div>` : '';
    const btns = (m.links || []).map(l => {
      if (l.action === 'planner') return `<button type="button" onclick="closeDaynChat(); navigateTo('planner')" class="px-3 py-1 rounded-full bg-[#88AB8E] text-white text-[11px] font-semibold">${l.label}</button>`;
      if (l.action === 'direktori') return `<button type="button" onclick="closeDaynChat(); navigateTo('explore'); setExploreMode('direktori')" class="px-3 py-1 rounded-full bg-[#88AB8E] text-white text-[11px] font-semibold">${l.label}</button>`;
      if (l.action === 'map_focus') return `<button type="button" onclick="closeDaynChat(); focusNusantaraOnMap('${l.nusId}')" class="px-3 py-1 rounded-full bg-[#1C3124] text-[#F2F1EB] text-[11px] font-semibold">${l.label}</button>`;
      if (l.action === 'fallback') return `<button type="button" onclick="closeDaynChat(); openFallbackModal({ name: '${(l.name || '').replace(/'/g, "\\'")}', city: '${(l.city || '').replace(/'/g, "\\'")}', province: '${(l.province || '').replace(/'/g, "\\'")}', type: 'both', reason: 'Alternatif dari Dayn AI bila slot utama penuh' })" class="px-3 py-1 rounded-full bg-amber-600 text-white text-[11px] font-semibold">${l.label}</button>`;
      return `<button type="button" onclick="closeDaynChat(); openDetail('${l.id}')" class="px-3 py-1 rounded-full bg-[#88AB8E] text-white text-[11px] font-semibold">${l.label}</button>`;
    }).join('');
    return `
      <div class="flex flex-col items-start gap-1.5">
        <div class="max-w-[90%] bg-[#EEE7DA] text-[#1C3124] text-xs sm:text-sm px-4 py-3 rounded-2xl rounded-bl-sm border border-[#AFC8AD]/50 leading-relaxed">
          ${traceBadge}
          <div>${m.text}</div>
          ${cardsHtml}
        </div>
        ${btns ? `<div class="flex flex-wrap gap-1.5">${btns}</div>` : ''}
      </div>
    `;
  }).join('');
  box.scrollTop = box.scrollHeight;
  lucide.createIcons();
}

// ==================== PETA NUSANTARA, TRANSPORTASI & FALLBACK ====================
let pigiMap = null;
let pigiMarkersLayer = null;
let pigiRoutesLayer = null;

function getTransportInfoForProvince(provinsi, bandara) {
  const region = REGION_MAP[provinsi] || 'Jawa';
  const modes = [
    { type: 'Udara', icon: 'plane', name: `Pesawat ke Bandara ${bandara}`, note: 'Koneksi domestik dari CGK / SUB / HUB regional' }
  ];
  if (region === 'Jawa') {
    modes.push({ type: 'Kereta', icon: 'train-front', name: 'Kereta Api Jarak Jauh / KRL / Whoosh', note: 'Tersedia via KAI Access & stasiun kota' });
    modes.push({ type: 'Bus', icon: 'bus', name: 'Bus Eksekutif / Tol Trans-Jawa / Shuttle', note: 'Rute antar-kota & Damri Bandara' });
  } else if (region === 'Sumatra') {
    modes.push({ type: 'Darat', icon: 'bus', name: 'Bus Lintas Sumatra / Travel & Tol Trans-Sumatra', note: 'Penghubung antar-ibu kota provinsi' });
    if (provinsi === 'Kepulauan Riau' || provinsi === 'Kep. Bangka Belitung' || provinsi === 'Lampung') {
      modes.push({ type: 'Laut', icon: 'ship', name: 'Kapal Feri ASDP / Kapal Cepat Pelni', note: 'Penyeberangan antar-pulau reguler' });
    }
  } else if (region === 'Bali & Nusa Tenggara' || region === 'Maluku & Papua' || region === 'Sulawesi') {
    modes.push({ type: 'Laut', icon: 'ship', name: 'Kapal Pelni / Fast Boat / Feri Penyeberangan', note: 'Akses pelabuhan utama & wisata bahari' });
    modes.push({ type: 'Lokal', icon: 'car', name: 'Rental Mobil / Damri / Ojek Wisata Lokal', note: 'Menjangkau destinasi alam & pesisir' });
  } else {
    modes.push({ type: 'Darat & Sungai', icon: 'car', name: 'Travel Antar-Kabupaten & Speedboat Sungai', note: 'Akses darat & transportasi perairan Kalimantan' });
  }
  return {
    region,
    modes,
    summary: `Akses utama melalui Bandara ${bandara} dilanjutkan transportasi ${modes.slice(1).map(m => m.type).join(' & ')}.`
  };
}

function haversineKm(lat1, lon1, lat2, lon2) {
  const R = 6371;
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function findNearestNusantara(target, count = 3) {
  return ALL_NUSANTARA_DESTINATIONS
    .filter(d => d.id !== target.id)
    .map(d => ({ ...d, distKm: Math.round(haversineKm(target.lat, target.lng, d.lat, d.lng)) }))
    .sort((a, b) => a.distKm - b.distKm)
    .slice(0, count);
}

function isItemFull(id) {
  return Boolean(state.simulateFull || state.fullOverrides[id]);
}

function toggleDestFullStatus(id) {
  state.fullOverrides[id] = !state.fullOverrides[id];
  if (!document.getElementById('detailModal').classList.contains('hidden')) {
    openDetail(id);
  }
  if (state.activeTab === 'map') {
    renderNusantaraMap();
  }
  showToast(state.fullOverrides[id] ? 'Status diubah ke Penuh — opsi fallback aktif.' : 'Status dikembalikan ke Tersedia.');
}

function toggleSimulateFull() {
  state.simulateFull = !state.simulateFull;
  const btn = document.getElementById('simFullToggleBtn');
  const lbl = document.getElementById('simFullToggleLabel');
  if (lbl) lbl.textContent = 'Mode Simulasi Penuh: ' + (state.simulateFull ? 'ON' : 'OFF');
  if (btn) {
    btn.className = state.simulateFull
      ? 'px-4 py-2 rounded-xl border border-red-400 bg-red-50 text-red-800 text-xs font-semibold transition inline-flex items-center gap-1.5'
      : 'px-4 py-2 rounded-xl border border-[#AFC8AD] bg-[#EEE7DA] text-[#1C3124] text-xs font-semibold hover:bg-[#AFC8AD]/40 transition inline-flex items-center gap-1.5';
  }
  renderNusantaraMap();
  showToast(state.simulateFull ? 'Simulasi Penuh aktif: semua destinasi menampilkan opsi platform mitra!' : 'Mode Simulasi Penuh dimatikan.');
}

function initMapProvinceOptions() {
  const sel = document.getElementById('mapProvinceSelect');
  if (!sel || sel.options.length > 1) return;
  const provs = [...new Set(ALL_NUSANTARA_DESTINATIONS.map(d => d.provinsi))];
  provs.forEach(p => {
    const opt = document.createElement('option');
    opt.value = p;
    opt.textContent = p;
    sel.appendChild(opt);
  });
}

function selectMapRegion(region, btnEl) {
  state.mapRegion = region;
  document.getElementById('mapProvinceSelect').value = 'all';
  document.querySelectorAll('.map-reg-btn').forEach(b => {
    b.className = 'map-reg-btn shrink-0 px-4 py-2 rounded-full text-xs font-semibold bg-[#EEE7DA] text-[#1C3124]';
  });
  if (btnEl) btnEl.className = 'map-reg-btn shrink-0 px-4 py-2 rounded-full text-xs font-semibold bg-[#88AB8E] text-white';
  renderNusantaraMap();
  if (pigiMap && REGION_BOUNDS[region]) {
    pigiMap.fitBounds(REGION_BOUNDS[region], { padding: [20, 20] });
  }
}

function onMapProvinceChange() {
  state.mapRegion = 'all';
  renderNusantaraMap(true);
}

function initOrRefreshMap() {
  initMapProvinceOptions();
  if (!pigiMap && typeof L !== 'undefined') {
    pigiMap = L.map('nusantaraMap', { zoomControl: true }).setView([-2.2, 118.0], 5);
    L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}', {
      attribution: 'Tiles &copy; Esri &mdash; PIGI Nusantara',
      maxZoom: 18
    }).addTo(pigiMap);
    pigiRoutesLayer = L.layerGroup().addTo(pigiMap);
    pigiMarkersLayer = L.layerGroup().addTo(pigiMap);
  }
  if (pigiMap) {
    pigiMap.invalidateSize();
    renderNusantaraMap();
  }
}

function getFilteredNusantara() {
  const q = (document.getElementById('mapSearchInput')?.value || '').toLowerCase();
  const prov = document.getElementById('mapProvinceSelect')?.value || 'all';
  const cat = document.getElementById('mapCategorySelect')?.value || 'all';
  return ALL_NUSANTARA_DESTINATIONS.filter(d => {
    const matchReg = state.mapRegion === 'all' || REGION_MAP[d.provinsi] === state.mapRegion;
    const matchProv = prov === 'all' || d.provinsi === prov;
    const matchCat = cat === 'all' || d.kategori === cat;
    const matchQ = !q || d.destinasi.toLowerCase().includes(q) || d.provinsi.toLowerCase().includes(q) || d.kab_kota.toLowerCase().includes(q) || d.bandara.toLowerCase().includes(q);
    return matchReg && matchProv && matchCat && matchQ;
  });
}

function renderNusantaraMap(fitToResults = false) {
  const items = getFilteredNusantara();
  document.getElementById('mapCounterLabel').textContent = `Menampilkan ${items.length} dari ${ALL_NUSANTARA_DESTINATIONS.length} destinasi`;
  document.getElementById('mapListCount').textContent = `${items.length} hasil`;

  if (pigiMap && pigiMarkersLayer && pigiRoutesLayer) {
    pigiMarkersLayer.clearLayers();
    pigiRoutesLayer.clearLayers();

    const showFlight = document.getElementById('layerFlightCheck')?.checked;
    const showLandSea = document.getElementById('layerLandSeaCheck')?.checked;
    const cgkHub = [-6.1256, 106.6559];

    const seenProv = new Set();
    items.forEach(d => {
      if (!seenProv.has(d.provinsi)) {
        seenProv.add(d.provinsi);
        if (showFlight && d.provinsi !== 'DKI Jakarta') {
          L.polyline([cgkHub, [d.lat, d.lng]], {
            color: '#88AB8E',
            weight: 1.5,
            opacity: 0.45,
            dashArray: '5, 6'
          }).addTo(pigiRoutesLayer);
        }
      }
    });

    if (showLandSea && items.length > 1) {
      const byProv = {};
      items.forEach(d => { (byProv[d.provinsi] = byProv[d.provinsi] || []).push(d); });
      Object.values(byProv).forEach(arr => {
        if (arr.length > 1) {
          L.polyline(arr.map(x => [x.lat, x.lng]), {
            color: '#1C3124',
            weight: 2,
            opacity: 0.5
          }).addTo(pigiRoutesLayer);
        }
      });
    }

    items.forEach(d => {
      const full = isItemFull(d.id);
      const color = full ? '#DC2626' : (d.tingkat_biaya >= 3 ? '#D97706' : '#1C3124');
      const marker = L.circleMarker([d.lat, d.lng], {
        radius: full ? 8 : 6.5,
        fillColor: color,
        color: '#F2F1EB',
        weight: 2,
        opacity: 1,
        fillOpacity: 0.92
      });
      marker.bindPopup(`
        <div class="p-1 min-w-[200px]">
          <div class="text-[10px] font-bold uppercase text-[#88AB8E]">${d.provinsi} • Bandara ${d.bandara}</div>
          <div class="font-bold text-sm text-[#1C3124] mt-0.5">${d.destinasi}</div>
          <div class="text-[11px] text-[#526058] mt-0.5">${d.kab_kota} • ${costLabel(d.tingkat_biaya)}</div>
          <div class="mt-2 flex gap-1.5">
            <button type="button" onclick="selectNusantaraDest('${d.id}')" class="px-2.5 py-1 rounded-lg bg-[#88AB8E] text-white text-[11px] font-semibold">Info &amp; Transport</button>
            ${full ? `<button type="button" onclick="openFallbackModal({ name: '${d.destinasi.replace(/'/g, "\\'")}', city: '${d.kab_kota.replace(/'/g, "\\'")}', province: '${d.provinsi.replace(/'/g, "\\'")}', type: 'both', reason: 'Kuota destinasi/rute sedang penuh' })" class="px-2.5 py-1 rounded-lg bg-red-600 text-white text-[11px] font-semibold">Penuh • Alternatif</button>` : ''}
          </div>
        </div>
      `, { className: 'pigi-popup' });
      marker.on('click', () => selectNusantaraDest(d.id, false));
      marker.addTo(pigiMarkersLayer);
    });

    if (fitToResults && items.length > 0) {
      const bounds = L.latLngBounds(items.map(d => [d.lat, d.lng]));
      pigiMap.fitBounds(bounds, { padding: [35, 35], maxZoom: 9 });
    }
  }

  const grid = document.getElementById('mapDestGrid');
  const displayItems = items.slice(0, 24);
  grid.innerHTML = displayItems.map(d => {
    const full = isItemFull(d.id);
    return `
      <div class="bg-[#F2F1EB] rounded-2xl p-4 border ${full ? 'border-red-300' : 'border-[#AFC8AD]/60'} flex flex-col justify-between gap-3 shadow-xs">
        <div>
          <div class="flex items-center justify-between gap-2">
            <span class="px-2.5 py-0.5 rounded-full bg-[#EEE7DA] text-[#1C3124] text-[10px] font-bold">${d.provinsi}</span>
            <span class="px-2 py-0.5 rounded-full text-[10px] font-bold ${full ? 'bg-red-600 text-white' : 'bg-[#88AB8E]/20 text-[#1C3124]'}">
              ${full ? 'Penuh • Cek Mitra' : `✈️ ${d.bandara}`}
            </span>
          </div>
          <h3 class="font-editorial font-bold text-base text-[#1C3124] mt-2">${d.destinasi}</h3>
          <p class="text-[11px] text-[#526058]">${d.kab_kota} • ${d.kategori} • ${costLabel(d.tingkat_biaya)}</p>
          <p class="text-xs text-[#2C3531] mt-1.5 line-clamp-2">${d.deskripsi}</p>
        </div>
        <div class="flex flex-wrap gap-1.5 pt-2 border-t border-[#EEE7DA]">
          <button type="button" onclick="selectNusantaraDest('${d.id}', true)" class="px-3 py-1.5 rounded-xl bg-[#88AB8E] text-white text-[11px] font-semibold hover:bg-[#76997c] transition">Lihat di Peta</button>
          <button type="button" onclick="openFallbackModal({ name: '${d.destinasi.replace(/'/g, "\\'")}', city: '${d.kab_kota.replace(/'/g, "\\'")}', province: '${d.provinsi.replace(/'/g, "\\'")}', type: 'both', reason: '${full ? 'Kuota destinasi/transportasi penuh' : 'Cek jadwal & harga tiket di platform mitra'}' })" class="px-3 py-1.5 rounded-xl ${full ? 'bg-red-600 text-white' : 'bg-[#EEE7DA] text-[#1C3124]'} text-[11px] font-semibold transition">
            ${full ? 'Alternatif Penuh' : 'Booking Mitra'}
          </button>
          <button type="button" onclick="openDaynWithPrompt('Rute dan tips ke ${d.destinasi.replace(/'/g, "\\'")} ${d.provinsi}')" class="px-2.5 py-1.5 rounded-xl bg-[#F2F1EB] border border-[#AFC8AD] text-[#1C3124] text-[11px] font-semibold">Dayn AI</button>
        </div>
      </div>
    `;
  }).join('') + (items.length > 24 ? `<div class="col-span-full text-center text-xs text-[#526058] py-2">Menampilkan 24 teratas dari ${items.length} destinasi — gunakan filter provinsi atau pencarian untuk menyaring lebih spesifik.</div>` : '');

  renderSelectedTransportPanel();
}

function selectNusantaraDest(id, fly = true) {
  state.selectedNusantaraId = id;
  const d = ALL_NUSANTARA_DESTINATIONS.find(x => x.id === id);
  if (d && pigiMap && fly) {
    pigiMap.flyTo([d.lat, d.lng], 9, { duration: 0.8 });
  }
  renderSelectedTransportPanel();
}

function focusNusantaraOnMap(id) {
  state.selectedNusantaraId = id;
  navigateTo('map');
  setTimeout(() => {
    const d = ALL_NUSANTARA_DESTINATIONS.find(x => x.id === id);
    if (d && pigiMap) {
      pigiMap.flyTo([d.lat, d.lng], 8, { duration: 0.9 });
    }
    renderSelectedTransportPanel();
  }, 150);
}

function renderSelectedTransportPanel() {
  const panel = document.getElementById('mapTransportPanel');
  if (!panel) return;
  const d = ALL_NUSANTARA_DESTINATIONS.find(x => x.id === state.selectedNusantaraId) || ALL_NUSANTARA_DESTINATIONS[0];
  const trans = getTransportInfoForProvince(d.provinsi, d.bandara);
  const full = isItemFull(d.id);
  const nearest = findNearestNusantara(d, 2);

  panel.innerHTML = `
    <div class="space-y-3">
      <div class="flex items-center justify-between gap-2">
        <span class="px-2.5 py-1 rounded-full bg-[#88AB8E]/20 text-[#1C3124] text-[11px] font-bold">${d.provinsi}</span>
        <button type="button" onclick="toggleDestFullStatus('${d.id}')" class="px-2.5 py-1 rounded-full text-[10px] font-bold ${full ? 'bg-red-600 text-white' : 'bg-[#88AB8E] text-white'}">
          ${full ? 'Status: PENUH (Klik ubah)' : 'Status: Tersedia'}
        </button>
      </div>
      <div>
        <h3 class="font-editorial text-xl font-bold text-[#1C3124]">${d.destinasi}</h3>
        <p class="text-xs text-[#526058]">${d.kab_kota} • Ibu kota: ${d.ibu_kota} • ${costLabel(d.tingkat_biaya)}</p>
        <p class="text-xs text-[#2C3531] mt-2 leading-relaxed">${d.deskripsi}</p>
      </div>
      <div class="border-t border-[#AFC8AD]/50 pt-3">
        <div class="text-xs font-bold uppercase text-[#526058] mb-2">Akses Transportasi (${d.bandara})</div>
        <div class="space-y-2">
          ${trans.modes.map(m => `
            <div class="bg-[#EEE7DA]/80 rounded-xl p-2.5 border border-[#AFC8AD]/40 flex items-start gap-2.5">
              <div class="w-7 h-7 rounded-lg bg-[#88AB8E]/20 text-[#1C3124] flex items-center justify-center shrink-0">
                <i data-lucide="${m.icon}" class="w-3.5 h-3.5"></i>
              </div>
              <div>
                <div class="text-xs font-bold text-[#1C3124]">${m.name}</div>
                <div class="text-[11px] text-[#526058]">${m.note}</div>
              </div>
            </div>
          `).join('')}
        </div>
      </div>
    </div>
    <div class="space-y-2 pt-3 border-t border-[#AFC8AD]/50">
      ${full ? `<div class="p-2.5 rounded-xl bg-red-50 border border-red-200 text-[11px] text-red-800 font-medium">⚠️ Kuota utama penuh! Cek ketersediaan di Tiket.com / Traveloka atau pilih alternatif terdekat: ${nearest.map(n => n.destinasi).join(', ')}.</div>` : ''}
      <button type="button" onclick="openFallbackModal({ name: '${d.destinasi.replace(/'/g, "\\'")}', city: '${d.kab_kota.replace(/'/g, "\\'")}', province: '${d.provinsi.replace(/'/g, "\\'")}', bandara: '${d.bandara}', lat: ${d.lat}, lng: ${d.lng}, type: 'both', reason: '${full ? 'Slot destinasi/transportasi sedang penuh' : 'Bandingkan harga & jadwal transportasi di platform mitra'}' })" class="w-full py-2.5 rounded-xl ${full ? 'bg-red-600 hover:bg-red-700' : 'bg-[#1C3124] hover:bg-[#2C3531]'} text-white text-xs font-semibold transition flex items-center justify-center gap-1.5">
        <i data-lucide="external-link" class="w-3.5 h-3.5"></i> ${full ? 'Buka Alternatif Penuh (Tiket.com / Traveloka)' : 'Cek Tiket & Transport di Mitra'}
      </button>
      <a href="https://www.google.com/maps/search/?api=1&query=${d.lat},${d.lng}" target="_blank" rel="noopener noreferrer" class="w-full py-2 rounded-xl bg-[#EEE7DA] text-[#1C3124] text-xs font-semibold flex items-center justify-center gap-1.5 hover:bg-[#AFC8AD]/40 transition">
        <i data-lucide="map-pin" class="w-3.5 h-3.5"></i> Buka Koordinat di Google Maps
      </a>
    </div>
  `;
  lucide.createIcons();
}

function openFallbackModal(ctx = {}) {
  const name = ctx.name || 'Destinasi Nusantara';
  const city = ctx.city || 'Indonesia';
  const qEnc = encodeURIComponent(name + ' ' + city);
  const qCity = encodeURIComponent(city);

  document.getElementById('fallbackTitle').textContent = `Alternatif untuk ${name}`;
  document.getElementById('fallbackSubtitle').textContent = ctx.reason || 'Hubungkan langsung ke platform booking mitra resmi atau pilih destinasi terdekat yang masih tersedia.';

  const matchCsv = ALL_NUSANTARA_DESTINATIONS.find(d => d.destinasi === name || (ctx.lat && d.lat === ctx.lat));
  const nearest = matchCsv ? findNearestNusantara(matchCsv, 3) : ALL_NUSANTARA_DESTINATIONS.slice(0, 3);

  const platforms = [
    {
      name: 'Tiket.com',
      badge: 'Tiket Wisata, Pesawat & Hotel',
      desc: `Cari kuota tiket masuk, penerbangan ke ${ctx.bandara || city}, atau penginapan alternatif di Tiket.com.`,
      url: `https://www.tiket.com/to-do/search?q=${qEnc}`,
      flightUrl: `https://www.tiket.com/pesawat`,
      color: 'bg-[#0064D2] text-white'
    },
    {
      name: 'Traveloka',
      badge: 'Xperience, Tiket Pesawat & Bus',
      desc: `Cek ketersediaan Xperience, bus AKAP, rental mobil, dan hotel sekitar ${city} di Traveloka.`,
      url: `https://www.traveloka.com/id-id/activities/search?spec=${qEnc}`,
      flightUrl: `https://www.traveloka.com/id-id/flight`,
      color: 'bg-[#0194F3] text-white'
    },
    {
      name: 'Trip.com',
      badge: 'Akomodasi & Atraksi Global',
      desc: `Referensi akomodasi & atraksi yang juga terhubung di direktori PIGI untuk area ${city}.`,
      url: `https://id.trip.com/search/things-to-do?keyword=${qCity}`,
      flightUrl: `https://id.trip.com/flights/`,
      color: 'bg-[#287DFA] text-white'
    },
    {
      name: 'KAI Access & Pelni',
      badge: 'Transportasi Darat & Laut Resmi',
      desc: `Alternatif kereta api (Jawa/Sumatra) atau kapal laut Pelni bila tiket pesawat penuh.`,
      url: `https://booking.kai.id/`,
      flightUrl: `https://www.pelni.co.id/`,
      color: 'bg-[#1C3124] text-[#F2F1EB]'
    }
  ];

  document.getElementById('fallbackBody').innerHTML = `
    <div>
      <h4 class="font-editorial font-bold text-base text-[#1C3124] mb-3">1. Cek &amp; Booking di Platform Mitra Eksternal</h4>
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
        ${platforms.map(p => `
          <div class="bg-[#EEE7DA]/80 rounded-2xl p-4 border border-[#AFC8AD]/60 flex flex-col justify-between gap-3">
            <div>
              <div class="flex items-center justify-between gap-2">
                <span class="font-bold text-sm text-[#1C3124]">${p.name}</span>
                <span class="px-2 py-0.5 rounded-full bg-[#F2F1EB] text-[10px] font-semibold text-[#526058]">${p.badge}</span>
              </div>
              <p class="text-xs text-[#526058] mt-1.5 leading-relaxed">${p.desc}</p>
            </div>
            <div class="flex flex-wrap gap-2">
              <a href="${p.url}" target="_blank" rel="noopener noreferrer" class="px-3 py-1.5 rounded-xl ${p.color} text-xs font-semibold inline-flex items-center gap-1 hover:opacity-90 transition">
                <i data-lucide="external-link" class="w-3 h-3"></i> Buka ${p.name}
              </a>
              <a href="${p.flightUrl}" target="_blank" rel="noopener noreferrer" class="px-3 py-1.5 rounded-xl bg-[#F2F1EB] border border-[#AFC8AD] text-[#1C3124] text-xs font-semibold hover:bg-[#AFC8AD]/30 transition">
                Cek Transport
              </a>
            </div>
          </div>
        `).join('')}
      </div>
    </div>

    <div class="border-t border-[#AFC8AD]/50 pt-4">
      <h4 class="font-editorial font-bold text-base text-[#1C3124] mb-3">2. Rekomendasi Destinasi Alternatif Terdekat (Kuota Tersedia)</h4>
      <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
        ${nearest.map(n => `
          <div class="bg-[#F2F1EB] rounded-2xl p-3.5 border border-[#AFC8AD]/60 flex flex-col justify-between gap-2">
            <div>
              <span class="text-[10px] font-bold text-[#88AB8E] uppercase">${n.provinsi}${n.distKm ? ` • ±${n.distKm} km` : ''}</span>
              <div class="font-bold text-xs text-[#1C3124] mt-0.5">${n.destinasi}</div>
              <div class="text-[11px] text-[#526058] mt-0.5">${n.kab_kota} • ${costLabel(n.tingkat_biaya)}</div>
            </div>
            <button type="button" onclick="closeFallbackModal(); focusNusantaraOnMap('${n.id}')" class="w-full py-1.5 rounded-xl bg-[#88AB8E] text-white text-[11px] font-semibold hover:bg-[#76997c] transition">
              Pindah ke Destinasi Ini
            </button>
          </div>
        `).join('')}
      </div>
    </div>
  `;
  document.getElementById('fallbackModal').classList.remove('hidden');
  lucide.createIcons();
}

function closeFallbackModal() {
  document.getElementById('fallbackModal').classList.add('hidden');
}

// ==================== TESTIMONIALS SECTION ====================
function setTestimonialFilter(role, btnEl) {
  state.testimonialFilter = role;
  document.querySelectorAll('.testi-filter-btn').forEach(b => {
    b.className = 'testi-filter-btn px-3 py-1.5 rounded-full text-xs font-semibold bg-[#EEE7DA] text-[#1C3124]';
  });
  if (btnEl) btnEl.className = 'testi-filter-btn px-3 py-1.5 rounded-full text-xs font-semibold bg-[#88AB8E] text-white';
  renderTestimonials();
}

function toggleTestimonialForm() {
  const form = document.getElementById('testimonialForm');
  if (form) form.classList.toggle('hidden');
}

function submitTestimonial(e) {
  e.preventDefault();
  const name = document.getElementById('testiName').value.trim();
  const dest = document.getElementById('testiDest').value.trim();
  const role = document.getElementById('testiType').value;
  const text = document.getElementById('testiText').value.trim();
  if (!name || !dest || !text) return;
  state.testimonials.unshift({ id: 't-' + Date.now(), name, role, dest, rating: 5, text });
  e.target.reset();
  toggleTestimonialForm();
  renderTestimonials();
  showToast('Terima kasih! Testimonimu sudah tampil di Beranda PIGI.');
}

function renderTestimonials() {
  const grid = document.getElementById('testimonialsGrid');
  if (!grid) return;
  const list = state.testimonials.filter(t => state.testimonialFilter === 'all' || t.role === state.testimonialFilter);
  grid.innerHTML = list.map(t => `
    <div class="bg-[#EEE7DA]/80 rounded-2xl p-5 border border-[#AFC8AD]/50 flex flex-col justify-between gap-4 shadow-xs">
      <div>
        <div class="flex items-center justify-between gap-2 mb-2">
          <div class="flex items-center gap-0.5 text-[#88AB8E]">
            ${'★'.repeat(t.rating)}
          </div>
          <span class="px-2.5 py-0.5 rounded-full bg-[#F2F1EB] text-[#1C3124] text-[10px] font-semibold border border-[#AFC8AD]/50">${t.role}</span>
        </div>
        <p class="text-xs sm:text-sm text-[#2C3531] leading-relaxed">"${t.text}"</p>
      </div>
      <div class="pt-3 border-t border-[#AFC8AD]/40 flex items-center justify-between gap-2">
        <div>
          <div class="font-bold text-xs text-[#1C3124]">${t.name}</div>
          <div class="text-[11px] text-[#526058]">${t.dest}</div>
        </div>
        <span class="inline-flex items-center gap-1 text-[10px] font-semibold text-[#88AB8E]">
          <i data-lucide="badge-check" class="w-3.5 h-3.5"></i> Terverifikasi
        </span>
      </div>
    </div>
  `).join('');
  lucide.createIcons();
}

// ==================== SAVED PAGE ====================
function renderSaved() {
  const savedList = state.destinations.filter(d => state.savedIds.includes(d.id));
  document.getElementById('savedCountBadge').textContent = `${savedList.length} destinasi tersimpan`;
  const grid = document.getElementById('savedGrid');
  grid.innerHTML = savedList.length ? savedList.map(d => createDestCard(d, false)).join('') : `
    <div class="col-span-full bg-[#EEE7DA] rounded-2xl p-10 text-center">
      <p class="font-editorial text-xl font-bold text-[#1C3124]">Belum ada destinasi tersimpan</p>
      <p class="text-xs text-[#526058] mt-1">Tekan ikon hati pada destinasi favoritmu di Beranda atau Jelajahi.</p>
      <button type="button" onclick="navigateTo('explore')" class="mt-4 px-5 py-2.5 rounded-xl bg-[#88AB8E] text-white text-xs font-semibold">Jelajahi Sekarang</button>
    </div>
  `;
  lucide.createIcons();
}

// ==================== SMART TRAVEL PLANNER ====================
function generateItinerary() {
  const city = document.getElementById('planCity').value;
  const daysCount = parseInt(document.getElementById('planDays').value, 10) || 2;
  const pace = document.getElementById('planPace').value;
  const perDayLimit = pace === 'santai' ? 1 : (pace === 'sedang' ? 2 : 3);

  let pool = state.destinations.filter(d => d.city === city || (city === 'Yogyakarta' && d.city === 'Sleman'));
  if (!pool.length) pool = state.destinations.slice(0, 2);

  const days = [];
  let pIdx = 0;
  for (let i = 0; i < daysCount; i++) {
    const stops = [];
    for (let j = 0; j < perDayLimit && pIdx < pool.length; j++) {
      stops.push(pool[pIdx++].id);
    }
    days.push({ dayNumber: i + 1, stops });
  }
  state.itineraryDays = days;
  renderPlanner();
  showToast('Itinerary berhasil disusun!');
}

function addDestToPlanner(id) {
  if (!state.itineraryDays.length) generateItinerary();
  state.itineraryDays[0].stops.push(id);
  closeDetail();
  navigateTo('planner');
  showToast('Destinasi ditambahkan ke Hari 1');
}

function removeStop(dayIdx, stopIdx) {
  state.itineraryDays[dayIdx].stops.splice(stopIdx, 1);
  renderPlanner();
}

function moveStop(dayIdx, stopIdx, dir) {
  const arr = state.itineraryDays[dayIdx].stops;
  const target = stopIdx + dir;
  if (target < 0 || target >= arr.length) return;
  [arr[stopIdx], arr[target]] = [arr[target], arr[stopIdx]];
  renderPlanner();
}

function renderPlanner() {
  if (!state.itineraryDays.length) generateItinerary();
  const city = document.getElementById('planCity').value;
  const dateStr = document.getElementById('planDate').value;
  const travelers = Math.max(1, parseInt(document.getElementById('planTravelers').value, 10) || 1);
  const budget = parseInt(document.getElementById('planBudget').value, 10) || 0;
  const transport = document.getElementById('planTransport').value;

  document.getElementById('itineraryHeaderTitle').textContent = `Itinerary ${city} (${state.itineraryDays.length} Hari)`;
  document.getElementById('itineraryHeaderSub').textContent = `Mulai ${dateStr} • ${travelers} wisatawan • ${transport}`;

  // Cost Calculator & Feasibility Checker
  let totalTicketPerPerson = 0;
  const warnings = [];
  const startDateObj = new Date(dateStr + 'T00:00:00');

  const daysHtml = state.itineraryDays.map((day, dIdx) => {
    const currentDate = new Date(startDateObj);
    currentDate.setDate(startDateObj.getDate() + dIdx);
    const weekday = currentDate.getDay(); // 1 = Monday

    if (day.stops.length >= 3) {
      warnings.push(`Hari ${day.dayNumber}: Jadwal cukup padat (${day.stops.length} destinasi). Pastikan menyisakan waktu istirahat.`);
    }

    const stopsHtml = day.stops.map((id, sIdx) => {
      const d = state.destinations.find(x => x.id === id);
      if (!d) return '';
      totalTicketPerPerson += d.ticketPrice;
      if (d.closedDays && d.closedDays.includes(weekday)) {
        warnings.push(`Hari ${day.dayNumber}: ${d.name} memiliki penutupan Zona 1 pada hari Senin. Pertimbangkan memindahkan ke hari lain.`);
      }
      return `
        <div class="bg-[#F2F1EB] rounded-2xl p-4 border border-[#AFC8AD]/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div class="flex items-center gap-3">
            <img src="${d.image}" alt="${d.name}" class="w-16 h-16 rounded-xl object-cover shrink-0" />
            <div>
              <div class="text-[11px] font-semibold text-[#88AB8E]">Perhentian #${sIdx + 1} • ${d.hours}</div>
              <h4 class="font-editorial font-bold text-base text-[#1C3124] cursor-pointer hover:underline" onclick="openDetail('${d.id}')">${d.name}</h4>
              <div class="text-xs text-[#526058]">Tiket: ${formatRp(d.ticketPrice)}/org • Durasi: ${d.durationText}</div>
            </div>
          </div>
          <div class="flex items-center gap-1.5 self-end sm:self-center">
            <button type="button" onclick="moveStop(${dIdx}, ${sIdx}, -1)" class="p-1.5 rounded-lg bg-[#EEE7DA] hover:bg-[#AFC8AD]/40" title="Geser naik"><i data-lucide="chevron-up" class="w-4 h-4"></i></button>
            <button type="button" onclick="moveStop(${dIdx}, ${sIdx}, 1)" class="p-1.5 rounded-lg bg-[#EEE7DA] hover:bg-[#AFC8AD]/40" title="Geser turun"><i data-lucide="chevron-down" class="w-4 h-4"></i></button>
            <button type="button" onclick="removeStop(${dIdx}, ${sIdx})" class="p-1.5 rounded-lg bg-[#EEE7DA] hover:bg-red-100 text-[#1C3124]" title="Hapus"><i data-lucide="trash-2" class="w-4 h-4"></i></button>
          </div>
        </div>
      `;
    }).join('');

    return `
      <div class="bg-[#EEE7DA]/60 rounded-2xl p-5 border border-[#AFC8AD]/50 space-y-3">
        <div class="flex items-center justify-between">
          <h3 class="font-editorial text-lg font-bold text-[#1C3124]">Hari ${day.dayNumber} — ${currentDate.toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'short' })}</h3>
          <span class="text-xs font-semibold text-[#526058]">${day.stops.length} destinasi</span>
        </div>
        ${stopsHtml || '<p class="text-xs text-[#526058]">Belum ada destinasi di hari ini.</p>'}
      </div>
    `;
  }).join('');

  document.getElementById('itineraryDaysContainer').innerHTML = daysHtml;

  const totalTicketGroup = totalTicketPerPerson * travelers;
  const feasibilityStatus = warnings.some(w => w.includes('penutupan')) ? 'CONFLICT' : (warnings.length ? 'TIGHT' : 'FEASIBLE');
  const feasBadge = feasibilityStatus === 'FEASIBLE'
    ? '<span class="px-2.5 py-1 rounded-full bg-[#88AB8E] text-white text-xs font-bold">FEASIBLE • Layak</span>'
    : (feasibilityStatus === 'TIGHT'
      ? '<span class="px-2.5 py-1 rounded-full bg-amber-600 text-white text-xs font-bold">TIGHT • Jadwal Padat</span>'
      : '<span class="px-2.5 py-1 rounded-full bg-red-600 text-white text-xs font-bold">CONFLICT • Perlu Penyesuaian</span>');

  document.getElementById('plannerSummaryBox').innerHTML = `
    <div>
      <div class="flex items-center justify-between gap-2 mb-2">
        <h3 class="font-editorial text-lg font-bold text-[#1C3124]">Kalkulator Biaya & Kelayakan</h3>
        ${feasBadge}
      </div>
      <div class="space-y-1.5 text-xs text-[#2C3531]">
        <div class="flex justify-between"><span>Tiket Masuk Terverifikasi (${travelers} org)</span><strong>${formatRp(totalTicketGroup)}</strong></div>
        <div class="flex justify-between"><span>Biaya per Orang (Tiket)</span><strong>${formatRp(totalTicketPerPerson)}</strong></div>
        <div class="flex justify-between text-[#526058]"><span>Akomodasi & Makan</span><span>Belum tersedia (tergantung pilihan)</span></div>
        <div class="flex justify-between pt-2 border-t border-[#AFC8AD]/50"><span>Anggaran Kamu</span><strong>${formatRp(budget)}</strong></div>
      </div>
    </div>
    ${warnings.length ? `
      <div class="p-3 rounded-xl bg-[#EEE7DA] border border-[#AFC8AD] text-xs text-[#1C3124] space-y-1">
        <strong>Catatan Pemeriksa Kelayakan:</strong>
        ${warnings.map(w => `<div>• ${w}</div>`).join('')}
      </div>
    ` : '<p class="text-xs text-[#526058]">Semua jam buka dan hari operasional destinasi terverifikasi cocok dengan tanggal rencanamu.</p>'}
  `;
  lucide.createIcons();
}

function saveCurrentTrip() {
  const city = document.getElementById('planCity').value;
  const date = document.getElementById('planDate').value;
  const travelers = parseInt(document.getElementById('planTravelers').value, 10) || 1;
  state.savedTrips.unshift({
    id: 'trip-' + Date.now(),
    title: `Perjalanan ${city} (${state.itineraryDays.length} Hari)`,
    city, date, travelers
  });
  showToast('Rencana perjalanan disimpan ke Profil!');
}

function shareItinerary() {
  const city = document.getElementById('planCity').value;
  const text = `Rencana Perjalanan PIGI ke ${city} (${state.itineraryDays.length} Hari) — dibuat di pigi.`;
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(() => showToast('Ringkasan itinerary disalin!')).catch(() => showToast('Siap dibagikan: ' + text));
  } else {
    showToast('Siap dibagikan: ' + text);
  }
}

// ==================== PROFILE, PREMIUM & ADMIN CMS ====================
function setProfileTab(tab) {
  document.getElementById('profileAkunWrap').classList.toggle('hidden', tab !== 'akun');
  document.getElementById('profileAdminWrap').classList.toggle('hidden', tab !== 'admin');
  document.getElementById('profTab-akun').className = tab === 'akun' ? 'px-4 py-2 rounded-xl text-xs font-semibold bg-[#88AB8E] text-white' : 'px-4 py-2 rounded-xl text-xs font-semibold text-[#1C3124]';
  document.getElementById('profTab-admin').className = tab === 'admin' ? 'px-4 py-2 rounded-xl text-xs font-semibold bg-[#88AB8E] text-white' : 'px-4 py-2 rounded-xl text-xs font-semibold text-[#1C3124]';
  renderProfile();
}

function renderProfile() {
  document.getElementById('userDisplayName').textContent = state.user.name;
  document.getElementById('userEmailText').textContent = state.user.email + ' • Mode Simulasi';
  document.getElementById('userAvatarInitial').textContent = state.user.name.charAt(0).toUpperCase();
  document.getElementById('userPlanPill').textContent = state.subscription.active ? state.subscription.label + ' (Aktif)' : 'Paket Gratis';

  document.getElementById('prefChips').innerHTML = state.user.preferences.length
    ? state.user.preferences.map(p => `<span class="px-3 py-1 rounded-full bg-[#EEE7DA] text-xs font-semibold text-[#1C3124]">${p}</span>`).join('')
    : '<span class="text-xs text-[#526058]">Preferensi kosong.</span>';

  document.getElementById('savedTripsList').innerHTML = state.savedTrips.map(t => `
    <div class="bg-[#F2F1EB] rounded-xl p-4 border border-[#AFC8AD]/50 flex items-center justify-between gap-3">
      <div>
        <div class="font-bold text-sm text-[#1C3124]">${t.title}</div>
        <div class="text-xs text-[#526058]">${t.city} • Mulai ${t.date} • ${t.travelers} wisatawan</div>
      </div>
      <button type="button" onclick="navigateTo('planner')" class="px-3 py-1.5 rounded-lg bg-[#88AB8E] text-white text-xs font-semibold">Buka</button>
    </div>
  `).join('');

  // Admin CMS Table
  document.getElementById('adminDestCount').textContent = state.destinations.length;
  document.getElementById('adminDestTable').innerHTML = state.destinations.map(d => `
    <div class="p-3 rounded-xl bg-[#EEE7DA]/60 border border-[#AFC8AD]/40 flex items-center justify-between gap-2 text-xs">
      <div>
        <div class="font-bold text-[#1C3124]">${d.name} <span class="font-normal text-[#526058]">(${d.city})</span></div>
        <div class="text-[#526058]">Sumber: ${d.sourceName} • Verifikasi: ${d.lastVerifiedAt}</div>
      </div>
      <span class="px-2 py-0.5 rounded-full bg-[#88AB8E]/20 text-[#1C3124] font-semibold">${d.verificationStatus}</span>
    </div>
  `).join('');

  document.getElementById('adminReportsList').innerHTML = state.reports.length
    ? state.reports.map(r => `<div class="p-2.5 rounded-lg bg-[#EEE7DA]"><strong>${r.destName}</strong> (${r.field}): ${r.note}</div>`).join('')
    : 'Belum ada laporan masuk dari pengguna.';
}

function clearPreferences() {
  state.user.preferences = [];
  renderProfile();
  showToast('Preferensi perjalanan dihapus');
}

function adminAddDestination(e) {
  e.preventDefault();
  const name = document.getElementById('admName').value.trim();
  const city = document.getElementById('admCity').value.trim();
  const province = document.getElementById('admProv').value.trim();
  const price = parseInt(document.getElementById('admPrice').value, 10) || 0;
  const hours = document.getElementById('admHours').value.trim() || 'Informasi belum tersedia';
  const sourceName = document.getElementById('admSource').value.trim();
  const shortDesc = document.getElementById('admDesc').value.trim() || 'Destinasi baru ditambahkan melalui Admin CMS.';

  state.destinations.unshift({
    id: 'custom-' + Date.now(),
    name, city, province,
    address: `${city}, ${province}`,
    categories: ['Hidden Gems', 'Wisata Alam'],
    travelTypes: ['Solo', 'Keluarga'],
    image: 'images/pigi-img-01.jpg',
    shortDesc,
    ticketPrice: price,
    priceDisplay: price === 0 ? 'Gratis / Informasi belum tersedia' : formatRp(price),
    hours,
    closedDays: [],
    durationText: '1 – 2 jam',
    durationMinutes: 90,
    popularScore: 85,
    isFeatured: false,
    isUnique: false,
    facilities: ['Informasi belum tersedia'],
    attractions: [name],
    historyBasic: shortDesc,
    historyPremium: 'Konten mendalam sedang disiapkan oleh tim editorial PIGI.',
    etiquette: 'Ikuti aturan pengelola setempat dan jaga kebersihan.',
    tips: ['Periksa cuaca dan jam buka sebelum berangkat.'],
    bestTimes: {
      Pagi: { label: 'Direkomendasikan', reason: 'Udara pagi lebih segar.' },
      Siang: { label: 'Normal', reason: 'Sesuai jam operasional.' },
      Sore: { label: 'Normal', reason: 'Cahaya sore nyaman.' },
      Malam: { label: 'Informasi belum tersedia', reason: 'Cek jam tutup lokasi.' }
    },
    video: { title: 'Panduan ' + name, duration: '02:00', subtitles: [shortDesc] },
    nearby: [],
    sourceName,
    sourceUrl: '#',
    lastVerifiedAt: 'Baru ditambahkan',
    verificationStatus: 'VERIFIED'
  });
  e.target.reset();
  renderProfile();
  renderHome();
  showToast('Destinasi baru dipublikasikan!');
}

// ==================== MODALS: PREMIUM, AUTH, REPORT ====================
function openPremiumModal() { document.getElementById('premiumModal').classList.remove('hidden'); lucide.createIcons(); }
function closePremiumModal() { document.getElementById('premiumModal').classList.add('hidden'); }
function activatePlan(plan, label) {
  state.subscription = { plan, label, active: true };
  document.getElementById('headerPlanText').textContent = label + ' ✓';
  closePremiumModal();
  showToast(label + ' aktif (Mode Demo)!');
  if (state.activeTab === 'profile') renderProfile();
}

function openAuthModal() { document.getElementById('authModal').classList.remove('hidden'); lucide.createIcons(); }
function closeAuthModal() { document.getElementById('authModal').classList.add('hidden'); }
function handleAuthSubmit(e) {
  e.preventDefault();
  state.user.name = document.getElementById('authNameInput').value.trim();
  state.user.email = document.getElementById('authEmailInput').value.trim();
  closeAuthModal();
  renderProfile();
  showToast('Selamat datang, ' + state.user.name + '!');
}

function openReportModal(id) {
  document.getElementById('reportDestId').value = id;
  document.getElementById('reportModal').classList.remove('hidden');
  lucide.createIcons();
}
function closeReportModal() { document.getElementById('reportModal').classList.add('hidden'); }
function submitReport(e) {
  e.preventDefault();
  const id = document.getElementById('reportDestId').value;
  const d = state.destinations.find(x => x.id === id);
  state.reports.unshift({
    destName: d ? d.name : id,
    field: document.getElementById('reportField').value,
    note: document.getElementById('reportNote').value.trim()
  });
  e.target.reset();
  closeReportModal();
  showToast('Terima kasih! Laporan masuk ke antrean Admin CMS.');
}

// ==================== BOOTSTRAP ====================
initExploreOptions();
renderHome();
navigateTo('home');
