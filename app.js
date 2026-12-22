/**
 * DIVINE BHARAT — Unified Sanatana Spiritual Ecosystem
 * Main Application Logic & Interactive Divine Engine
 * Rooted in warmth. Led by green.
 */

// State Management
const state = {
  lang: localStorage.getItem('sanvaya_lang') || 'en', // 'en', 'ta', or 'hi'
  activeCategory: 'home',
  isOmPlaying: false,
  audioCtx: null,
  omOscillators: [],
  omGainNode: null,
  diyaLit: localStorage.getItem('sanvaya_diya_lit') === 'true',
  diyaCount: parseInt(localStorage.getItem('sanvaya_diya_count') || '10842', 10),
  sadhanaInterval: null,
  sadhanaSecondsLeft: 0,
  sadhanaActive: false
};

// Category Showcase Banners (Inspired by Image 1)
const categoryBanners = {
  home: {
    eyebrow: "Ancient Karungali & Sacred Energy",
    headline: "Ancient Karungali Energy",
    subheadline: "Connected to Lord Murugan",
    desc: "Energized ebony wood artifacts, Karungali malas, and traditional protective talismans blessed at sacred shrines for focus, health, and spiritual protection.",
    btnText: "Shop Now",
    microTag: "For Strength & protection",
    bottomPill: "Shop Karungali →",
    image: "https://images.unsplash.com/photo-1609358905581-e5382c09b533?auto=format&fit=crop&w=800&q=80",
    actionTarget: "#pooja"
  },
  astrology: {
    eyebrow: "Vedic Jyotisha & Nadi Shastra",
    headline: "Certified Vedic Astrology Consultations",
    subheadline: "Guidance from Renowned Scholars",
    desc: "Decode your Janma Kundali, planetary Dasa Bhuktis, Prasanna questions, and Vaitheeswaran Koil Nadi palm leaf predictions with verified experts.",
    btnText: "Consult Now",
    microTag: "Starting from ₹499 • 100% Confidential",
    bottomPill: "Explore Astrology →",
    image: "https://images.unsplash.com/photo-1506703719100-a0f3a48c0f86?auto=format&fit=crop&w=800&q=80",
    actionTarget: "#astrology"
  },
  vastu: {
    eyebrow: "Sthapatya Veda & Sacred Living",
    headline: "Vedic Vastu Shastra for Home & Harmony",
    subheadline: "Directional Energy Balancing",
    desc: "Harmonize Ishanya (NE), Agni (SE), and Brahmasthan (Center) energy grids in your residence or workspace for sustained prosperity and peace.",
    btnText: "Book Vastu Audit",
    microTag: "Detailed 9-Grid Floorplan Analysis",
    bottomPill: "Explore Vastu Compass →",
    image: "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=800&q=80",
    actionTarget: "#vastu"
  },
  matrimony: {
    eyebrow: "Vivaha Samskara & Dharma",
    headline: "Sanatana Matrimony — Sacred Cultural Alignment",
    subheadline: "Spiritual Matchmaking & 10 Poruthams",
    desc: "Connect with culturally aligned, spiritually grounded brides and grooms with authentic Gotra, Kula Deivam, and horoscope compatibility verification.",
    btnText: "Find Soulmate",
    microTag: "100% Aadhaar & Family Verified",
    bottomPill: "Explore Matrimony →",
    image: "https://images.unsplash.com/photo-1583939003579-730e3918a45a?auto=format&fit=crop&w=800&q=80",
    actionTarget: "#matrimony"
  },
  wellness: {
    eyebrow: "Pranayama & Inner Stillness",
    headline: "Spiritual Wellbeing, Yoga & Sacred Sadhana",
    subheadline: "Guided Dhyana & Ashram Retreats",
    desc: "Harmonize your prana with daily mindful breathwork, pure 432Hz Om frequencies, and sacred spiritual retreat bookings in Velliangiri and Rishikesh.",
    btnText: "Begin Sadhana",
    microTag: "Daily Morning & Evening Guided Cycles",
    bottomPill: "Explore Wellness →",
    image: "https://images.unsplash.com/photo-1506126613408-eca07ce68773?auto=format&fit=crop&w=800&q=80",
    actionTarget: "#yoga"
  },
  travel: {
    eyebrow: "Sacred Kshetras & Tirthas",
    headline: "Curated Pilgrimage Circuits & Sacred Journeys",
    subheadline: "Navagraha, Arupadai Veedu & Divya Desams",
    desc: "Experience transformative yatra packages with priority darshan guidance, certified temple guides, comfortable stay, and sanctified meals.",
    btnText: "Plan Sacred Yatra",
    microTag: "All-Inclusive Spiritual Circuits",
    bottomPill: "Explore Pilgrimages →",
    image: "https://images.unsplash.com/photo-1544816155-12df9643f363?auto=format&fit=crop&w=800&q=80",
    actionTarget: "#pilgrimage"
  },
  temples: {
    eyebrow: "Aradhana & Doorstep Prasad",
    headline: "Temple Darshan, Archana & Sanctified Prasad",
    subheadline: "Special Poojas at Thanjavur & Madurai",
    desc: "Perform sacred Archana and Homam in your Gotra and Nakshatra at historic Tamil Nadu temples, receiving energized Vibhuti and Prasad at your door.",
    btnText: "Book Temple Pooja",
    microTag: "Vibhuti & Kumkum Dispatched Home",
    bottomPill: "Explore Temples →",
    image: "https://images.unsplash.com/photo-1582510003544-4d00b7f74220?auto=format&fit=crop&w=800&q=80",
    actionTarget: "#pooja"
  },
  knowledge: {
    eyebrow: "Sthala Puranam & Inscriptions",
    headline: "Temple Heritage & Sacred Knowledge Library",
    subheadline: "1,000+ Years of Ancient Chola Secrets",
    desc: "Explore translated temple stone inscriptions, Agamic architecture, shadow mysteries of Thanjavur Vimana, and authentic Vedic commentaries.",
    btnText: "Read Archives",
    microTag: "Curated by Heritage Scholars",
    bottomPill: "Explore Knowledge →",
    image: "https://images.unsplash.com/photo-1621847468516-1ed5d0df56fe?auto=format&fit=crop&w=800&q=80",
    actionTarget: "#heritage"
  },
  podcast: {
    eyebrow: "Pravachan & Acharya Satsang",
    headline: "Spiritual Podcasts & Sacred Discourses",
    subheadline: "Daily Teachings from Swamis & Scholars",
    desc: "Listen to inspiring talks on Kumbhabhishekam science, navigating corporate stress with Bhagavad Gita wisdom, and Tamil Siddha rejuvenation.",
    btnText: "Listen Now",
    microTag: "High-Fidelity Devotional Audio",
    bottomPill: "Explore Podcasts →",
    image: "https://images.unsplash.com/photo-1590602847861-f357a9332bbc?auto=format&fit=crop&w=800&q=80",
    actionTarget: "#media"
  }
};

// Search Suggestion Data (Aligned to the 11 Official Divine Bharat Services)
const searchDatabase = [
  { text: 'Astrology — Vedic Jothidam & Horoscope (Release 1 Active)', slug: 'astrology', target: '#jothidam-portal' },
  { text: 'Yoga & Wellness — Hatha, Pranayama & Meditation (Release 1 Active)', slug: 'yoga-wellness', target: '#common-enquiry' },
  { text: 'Temple Tour & Pilgrimage — Sacred Circuits (Enquiry Open)', slug: 'temple-tour-pilgrimage', target: '#explore-categories' },
  { text: 'Siddha & Ayurveda — Holistic Wellness Guidance (Enquiry Open)', slug: 'siddha-ayurveda', target: '#explore-categories' },
  { text: 'Healing — Sound, Pranic & Reiki Sessions (Enquiry Open)', slug: 'healing', target: '#explore-categories' },
  { text: 'Mantras & Chanting — Vedic Parayanam Circles (Enquiry Open)', slug: 'mantras-chanting', target: '#explore-categories' },
  { text: 'Spiritual Academy & Traditional Teaching (Enquiry Open)', slug: 'spiritual-academy-traditional-teaching', target: '#explore-categories' },
  { text: 'Sanatana Media & Heritage History (Enquiry Open)', slug: 'sanatana-media-heritage-history', target: '#explore-categories' },
  { text: 'Divine FM — Devotional Audio Programming (Enquiry Open)', slug: 'divine-fm', target: '#explore-categories' },
  { text: 'Divine Store — Sacred Essentials Enquiry (Enquiry Open)', slug: 'divine-store', target: '#explore-categories' },
  { text: 'Pooja & Ritual Services — Archana & Homam (Enquiry Open)', slug: 'pooja-ritual-services', target: '#explore-categories' },
  { text: 'Daily Panjangam & Auspicious Timings', slug: '', target: '#daily-panjangam' }
];

// Multilingual Dictionary
const i18n = {
  en: {
    welcome: "Welcome to Divine Bharat Spiritual Ecosystem",
    helpline: "Support: namaste@divinebharat.in",
    brand_sub: "Sanatana · Wellness · Heritage",
    search_placeholder: "Search services, consultations and heritage...",
    donation_btn: "Service Enquiry",
    login_btn: "Login / Register",
    nav_home: "Home",
    nav_astrology: "Astrology",
    nav_vastu: "Vastu",
    nav_matrimony: "Matrimony",
    nav_wellness: "Wellness",
    nav_travel: "Travel",
    nav_temples: "Temples",
    nav_knowledge: "Knowledge",
    nav_podcast: "Podcast",
    diya_title: "Daily Sacred Sankalpam & Diya",
    diya_unlit: "Touch the Diya to ignite your divine intention",
    diya_lit: "Your sacred flame is burning bright today. Om Namah Shivaya.",
    diya_btn: "Offer Prayer",
    diya_placeholder: "Enter your family prayer / Sankalpam...",
    diya_count_prefix: "Devotees united in prayer today:"
  },
  ta: {
    welcome: "டிவைன் பாரத் ஆன்மீக தளத்திற்கு நல்வரவு",
    helpline: "தொடர்பு: namaste@divinebharat.in",
    brand_sub: "வேத மரபு · ஆன்மீகம் · தர்மம்",
    search_placeholder: "நிபுணர்கள், கோவில் சேவைகள், ஆன்மீக ஞானம் தேடுக...",
    donation_btn: "கோசாலை / அன்னதானம்",
    login_btn: "உள்நுழைவு / பதிவு",
    nav_home: "முகப்பு",
    nav_astrology: "ஜோதிடம்",
    nav_vastu: "வாஸ்து",
    nav_matrimony: "வரன்",
    nav_wellness: "யோகா & நலன்",
    nav_travel: "யாத்திரை",
    nav_temples: "திருக்கோவில்கள்",
    nav_knowledge: "ஞானம்",
    nav_podcast: "சத்சங்கம்",
    diya_title: "தினசரி சங்கல்பம் & திருவிளக்கு ஏற்றுதல்",
    diya_unlit: "உங்கள் எண்ணம் ஈடேற திருவிளக்கைத் தொட்டு தீபம் ஏற்றுங்கள்",
    diya_lit: "உங்கள் திருவிளக்கு இன்று ஒளி வீசுகிறது. ஓம் நமச்சிவாய.",
    diya_btn: "சங்கல்பம் செய்க",
    diya_placeholder: "உங்கள் குடும்ப பிரார்த்தனை / சங்கல்பத்தை உள்ளிடவும்...",
    diya_count_prefix: "இன்று தீபம் ஏற்றிய பக்தர்கள்:"
  },
  hi: {
    welcome: "डिवाइन भारत आध्यात्मिक मंच में आपका स्वागत है",
    helpline: "संपर्क: namaste@divinebharat.in",
    brand_sub: "वैदिक · आध्यात्मिक · पारिस्थितिकी",
    search_placeholder: "ज्योतिषी, मंदिर सेवाएँ और आध्यात्मिक ज्ञान खोजें...",
    donation_btn: "गौशाला / दान",
    login_btn: "लॉग इन / पंजीकरण",
    nav_home: "होम",
    nav_astrology: "ज्योतिष",
    nav_vastu: "वास्तु",
    nav_matrimony: "विवाह",
    nav_wellness: "कल्याण व योग",
    nav_travel: "तीर्थ यात्रा",
    nav_temples: "मंदिर दर्शन",
    nav_knowledge: "ज्ञान",
    nav_podcast: "सत्संग",
    diya_title: "दैनिक पवित्र संकल्प और दीप प्रज्वलन",
    diya_unlit: "पवित्र संकल्प हेतु दीप को स्पर्श करें",
    diya_lit: "आपका पावन दीप आज प्रज्वलित है। ॐ नमः शिवाय।",
    diya_btn: "प्रार्थना अर्पित करें",
    diya_placeholder: "अपनी पारिवारिक मनोकामना / संकल्प लिखें...",
    diya_count_prefix: "आज दीप प्रज्वलित करने वाले भक्त:"
  }
};

// ==========================================================================
// 1. Dynamic Category Banner Switcher (Inspired by Image 1)
// ==========================================================================
function selectCategory(catKey) {
  state.activeCategory = catKey;
  const data = categoryBanners[catKey] || categoryBanners.home;

  // Update navigation link active class
  document.querySelectorAll('.category-nav-link').forEach(link => {
    link.classList.toggle('active', link.getAttribute('data-category') === catKey);
  });

  // Target elements in the banner card
  const eyebrow = document.getElementById('banner-eyebrow-text');
  const headline = document.getElementById('banner-headline-text');
  const subhead = document.getElementById('banner-subhead-text');
  const desc = document.getElementById('banner-desc-text');
  const ctaBtn = document.getElementById('banner-cta-button');
  const microTag = document.getElementById('banner-micro-tag-text');
  const bottomPill = document.getElementById('banner-bottom-pill-btn');
  const bannerImg = document.getElementById('banner-featured-img');
  const bannerCard = document.getElementById('featured-banner-card');

  if (!bannerCard) return;

  // Gentle transition
  bannerCard.style.opacity = '0.7';
  bannerCard.style.transform = 'translateY(2px)';

  setTimeout(() => {
    if (eyebrow) eyebrow.textContent = data.eyebrow;
    if (headline) headline.textContent = data.headline;
    if (subhead) subhead.textContent = data.subheadline;
    if (desc) desc.textContent = data.desc;
    if (ctaBtn) {
      ctaBtn.innerHTML = `<span>🪔</span> ${data.btnText}`;
      ctaBtn.onclick = () => {
        if (catKey === 'astrology') openModal('astrologer-modal');
        else if (catKey === 'temples' || catKey === 'home') openModal('pooja-modal');
        else {
          const target = document.querySelector(data.actionTarget);
          if (target) target.scrollIntoView({ behavior: 'smooth' });
        }
      };
    }
    if (microTag) microTag.textContent = data.microTag;
    if (bottomPill) {
      bottomPill.textContent = data.bottomPill;
      bottomPill.onclick = () => {
        const target = document.querySelector(data.actionTarget);
        if (target) target.scrollIntoView({ behavior: 'smooth' });
      };
    }
    if (bannerImg) {
      bannerImg.src = data.image;
      bannerImg.alt = data.headline;
    }

    bannerCard.style.opacity = '1';
    bannerCard.style.transform = 'translateY(0)';
  }, 150);
}

// ==========================================================================
// 2. Search Auto-Suggest Engine
// ==========================================================================
function initSearch() {
  const input = document.getElementById('header-search-input');
  const dropdown = document.getElementById('search-suggest-dropdown');
  if (!input || !dropdown) return;

  function renderSuggestions(query) {
    const q = query.toLowerCase().trim();
    const matches = q
      ? searchDatabase.filter(item => item.text.toLowerCase().includes(q))
      : searchDatabase.slice(0, 5);

    if (matches.length === 0) {
      dropdown.innerHTML = `<div style="padding:0.75rem 1.1rem; font-size:0.85rem; color:var(--text-secondary);">No direct matches found. Press Enter to search all.</div>`;
      dropdown.classList.add('open');
      return;
    }

    let html = `<div class="dropdown-header">Official Divine Bharat Services</div>`;
    matches.forEach(item => {
      html += `
        <div class="dropdown-item" data-slug="${escapeHtml(item.slug || '')}" data-target="${escapeHtml(item.target)}">
          <span>🪔</span>
          <span>${escapeHtml(item.text)}</span>
        </div>
      `;
    });
    dropdown.innerHTML = html;
    dropdown.classList.add('open');

    dropdown.querySelectorAll('.dropdown-item').forEach(el => {
      el.addEventListener('click', () => {
        const slug = el.getAttribute('data-slug');
        const target = el.getAttribute('data-target');
        dropdown.classList.remove('open');
        input.value = el.querySelector('span:nth-child(2)').textContent;
        if (slug && slug !== 'astrology' && target === '#common-enquiry') {
          focusCommonEnquiryService(slug);
          return;
        }
        if (slug && target === '#explore-categories') {
          const cardEl = document.querySelector(`[data-service-slug="${slug}"]`);
          if (cardEl) {
            cardEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
            return;
          }
        }
        const targetEl = target ? document.querySelector(target) : null;
        if (targetEl) targetEl.scrollIntoView({ behavior: 'smooth' });
      });
    });
  }

  input.addEventListener('focus', () => renderSuggestions(input.value));
  input.addEventListener('input', (e) => renderSuggestions(e.target.value));

  document.addEventListener('click', (e) => {
    if (!e.target.closest('.sunlit-search-wrap') && !e.target.closest('.header-search-container')) {
      dropdown.classList.remove('open');
    }
  });

  const form = document.getElementById('header-search-form');
  if (form) {
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const val = input.value.trim().toLowerCase();
      if (!val) return;
      dropdown.classList.remove('open');
      const match = searchDatabase.find((item) => item.text.toLowerCase().includes(val));
      if (match) {
        if (match.slug && match.target === '#explore-categories') {
          const cardEl = document.querySelector(`[data-service-slug="${match.slug}"]`);
          if (cardEl) {
            cardEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
            return;
          }
        }
        const targetEl = document.querySelector(match.target);
        if (targetEl) {
          targetEl.scrollIntoView({ behavior: 'smooth' });
          return;
        }
      }
      document.getElementById('explore-categories')?.scrollIntoView({ behavior: 'smooth' });
    });
  }
}

// ==========================================================================
// 3. Web Audio API Divine Sound Engine
// ==========================================================================
function getAudioContext() {
  if (!state.audioCtx) {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (AudioContextClass) {
      state.audioCtx = new AudioContextClass();
    }
  }
  if (state.audioCtx && state.audioCtx.state === 'suspended') {
    state.audioCtx.resume();
  }
  return state.audioCtx;
}

function playTempleBell() {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const harmonics = [
      { f: 587.33, g: 0.5, d: 3.2 },
      { f: 880.00, g: 0.35, d: 2.8 },
      { f: 1174.66, g: 0.25, d: 2.2 },
      { f: 1567.98, g: 0.15, d: 1.6 },
      { f: 2349.32, g: 0.08, d: 1.1 }
    ];

    harmonics.forEach(h => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(h.f, now);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(h.g * 0.35, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + h.d);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + h.d);
    });
    showToast("🔔 Temple Bell: Shanti, Shanti, Shanti");
  } catch (err) {
    console.warn("Audio Context error:", err);
  }
}

function toggleOmChant() {
  const btn = document.getElementById('om-toggle-btn');
  const ctx = getAudioContext();
  if (!ctx) return;

  if (state.isOmPlaying) {
    const now = ctx.currentTime;
    if (state.omGainNode) {
      state.omGainNode.gain.linearRampToValueAtTime(0.0001, now + 0.8);
      setTimeout(() => {
        state.omOscillators.forEach(o => {
          try { o.stop(); } catch(e){}
        });
        state.omOscillators = [];
        state.isOmPlaying = false;
        if (btn) btn.classList.remove('active');
      }, 800);
    }
  } else {
    const now = ctx.currentTime;
    state.omGainNode = ctx.createGain();
    state.omGainNode.gain.setValueAtTime(0.001, now);
    state.omGainNode.gain.linearRampToValueAtTime(0.25, now + 1.5);
    state.omGainNode.connect(ctx.destination);

    const freqs = [108, 216, 432, 434];
    state.omOscillators = freqs.map(f => {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now);
      osc.connect(state.omGainNode);
      osc.start(now);
      return osc;
    });

    state.isOmPlaying = true;
    if (btn) btn.classList.add('active');
    showToast("🕉️ 432Hz Om Sacred Resonance Activated");
  }
}

// ==========================================================================
// 4. Multilingual Engine (English | தமிழ் | हिन्दी)
// ==========================================================================
function setLanguage(langCode) {
  state.lang = langCode;
  localStorage.setItem('sanvaya_lang', langCode);

  document.querySelectorAll('.lang-btn').forEach(btn => {
    btn.classList.toggle('active', btn.getAttribute('data-lang') === langCode);
  });

  const dict = i18n[langCode] || i18n.en;

  // Text content replacements
  document.querySelectorAll('[data-i18n]').forEach(el => {
    const key = el.getAttribute('data-i18n');
    if (dict[key]) el.textContent = dict[key];
  });

  // Placeholder replacements
  document.querySelectorAll('[data-i18n-ph]').forEach(el => {
    const key = el.getAttribute('data-i18n-ph');
    if (dict[key]) el.placeholder = dict[key];
  });

  updateDiyaDisplay();
  showToast(`Language set to ${langCode === 'ta' ? 'தமிழ்' : langCode === 'hi' ? 'हिन्दी' : 'English'}`);
}

// ==========================================================================
// 5. Public Devotee Login Popup (15-second auto-trigger on every fresh visit)
// Strictly separate from Admin Portal authentication.
// ==========================================================================
const DEVOTEE_LOGIN_POPUP_DELAY_MS = 15000;
const DEVOTEE_AUTH_STORAGE_KEY = 'divine_bharat_devotee_session';

const devoteeLoginPopupState = {
  timerId: null,
  retryTimerId: null,
  shownThisVisit: false,
  dismissedThisVisit: false
};

function isPublicDevoteeAuthenticated() {
  if (
    window.DIVINE_BHARAT_DEVOTEE_AUTH === true ||
    (window.DIVINE_BHARAT_DEVOTEE_AUTH &&
      typeof window.DIVINE_BHARAT_DEVOTEE_AUTH === 'object' &&
      window.DIVINE_BHARAT_DEVOTEE_AUTH.authenticated === true)
  ) {
    return true;
  }

  try {
    const raw = localStorage.getItem(DEVOTEE_AUTH_STORAGE_KEY);
    if (!raw) return false;
    const parsed = JSON.parse(raw);
    if (!parsed || parsed.authenticated !== true) return false;
    if (parsed.expiresAt) {
      const exp = Date.parse(parsed.expiresAt);
      if (Number.isNaN(exp) || exp <= Date.now()) {
        return false;
      }
    }
    return true;
  } catch {
    return false;
  }
}

function clearDevoteeLoginPopupTimers() {
  if (devoteeLoginPopupState.timerId !== null) {
    clearTimeout(devoteeLoginPopupState.timerId);
    devoteeLoginPopupState.timerId = null;
  }
  if (devoteeLoginPopupState.retryTimerId !== null) {
    clearTimeout(devoteeLoginPopupState.retryTimerId);
    devoteeLoginPopupState.retryTimerId = null;
  }
}

function isAnotherPublicModalOpen() {
  const openModals = document.querySelectorAll('.modal-overlay.open');
  return openModals.length > 0;
}

function openLoginModal(tab) {
  const modal = document.getElementById('login-modal');
  if (!modal) return;
  clearDevoteeLoginPopupTimers();
  devoteeLoginPopupState.shownThisVisit = true;
  modal.classList.add('open');
  modal.setAttribute('aria-hidden', 'false');
  if (document.body && document.body.style) {
    document.body.style.overflow = 'hidden';
  }
  if (tab) switchLoginTab(tab);
}

function closeLoginModal() {
  const modal = document.getElementById('login-modal');
  clearDevoteeLoginPopupTimers();
  devoteeLoginPopupState.dismissedThisVisit = true;
  if (modal) {
    modal.classList.remove('open');
    modal.setAttribute('aria-hidden', 'true');
  }
  if (document.body && document.body.style) {
    document.body.style.overflow = '';
  }
}

function scheduleDevoteeLoginPopup() {
  const modal = document.getElementById('login-modal');
  if (!modal) return;
  if (isPublicDevoteeAuthenticated()) return;
  if (devoteeLoginPopupState.shownThisVisit || devoteeLoginPopupState.dismissedThisVisit) return;

  clearDevoteeLoginPopupTimers();
  devoteeLoginPopupState.timerId = setTimeout(() => {
    devoteeLoginPopupState.timerId = null;
    if (isPublicDevoteeAuthenticated()) return;
    if (devoteeLoginPopupState.shownThisVisit || devoteeLoginPopupState.dismissedThisVisit) return;

    // Avoid interrupting an active enquiry modal; retry cleanly once no other modal is open
    if (isAnotherPublicModalOpen()) {
      devoteeLoginPopupState.retryTimerId = setTimeout(() => {
        devoteeLoginPopupState.retryTimerId = null;
        if (
          !isPublicDevoteeAuthenticated() &&
          !devoteeLoginPopupState.shownThisVisit &&
          !devoteeLoginPopupState.dismissedThisVisit &&
          !isAnotherPublicModalOpen()
        ) {
          openLoginModal('devotee');
        }
      }, 3000);
      return;
    }

    openLoginModal('devotee');
  }, DEVOTEE_LOGIN_POPUP_DELAY_MS);
}

function handleDevoteeLoginFormSubmit(event) {
  event.preventDefault();
  const statusEl = document.getElementById('devotee-login-status');
  const ccEl = document.getElementById('devotee-login-country-code');
  const phoneEl = document.getElementById('devotee-login-phone');
  if (!statusEl) return;

  const rawPhone = phoneEl ? phoneEl.value.trim() : '';
  if (rawPhone) {
    const normalized = normalizeInternationalPhone(ccEl ? ccEl.value : '+91', rawPhone);
    if (!normalized) {
      statusEl.className = 'devotee-login-status is-error';
      statusEl.textContent =
        'Please enter a valid international mobile number (7–15 digits), or continue without signing in.';
      statusEl.hidden = false;
      return;
    }
  }

  // Honest Release 1 temporary state: never fake OTP dispatch or pretend login succeeded
  statusEl.className = 'devotee-login-status is-info';
  statusEl.textContent =
    'Mobile OTP login is not active yet because SMS provider integration is pending. No OTP was sent and you have not been signed in. You can submit any service enquiry directly as a guest.';
  statusEl.hidden = false;
}

function switchLoginTab(tabName) {
  document.querySelectorAll('.login-tab-btn').forEach(btn => {
    btn.classList.toggle('active', btn.getAttribute('data-tab') === tabName);
  });
  const devoteeForm = document.getElementById('devotee-login-form');
  const partnerForm = document.getElementById('partner-login-form');
  if (devoteeForm && partnerForm) {
    if (tabName === 'partner') {
      devoteeForm.style.display = 'none';
      partnerForm.style.display = 'block';
    } else {
      devoteeForm.style.display = 'block';
      partnerForm.style.display = 'none';
    }
  }
}

// ==========================================================================
// 6. Virtual Diya & Daily Sankalpam
// ==========================================================================
function updateDiyaDisplay() {
  const flame = document.getElementById('diya-flame');
  const prompt = document.getElementById('diya-prompt');
  const counter = document.getElementById('diya-counter');
  const dict = i18n[state.lang] || i18n.en;

  if (counter) counter.textContent = state.diyaCount.toLocaleString();

  if (state.diyaLit) {
    if (flame) flame.classList.remove('unlit');
    if (prompt) prompt.textContent = dict.diya_lit;
  } else {
    if (flame) flame.classList.add('unlit');
    if (prompt) prompt.textContent = dict.diya_unlit;
  }
}

function toggleDiya() {
  state.diyaLit = true;
  state.diyaCount += 1;
  localStorage.setItem('sanvaya_diya_lit', 'true');
  localStorage.setItem('sanvaya_diya_count', state.diyaCount.toString());

  playTempleBell();
  updateDiyaDisplay();
  showToast("🪔 Deepam Lit! May divine blessings illuminate your life.");
}

function submitSankalpam(e) {
  e.preventDefault();
  const input = document.getElementById('sankalpam-input');
  if (!input || !input.value.trim()) return;

  const text = input.value.trim();
  const list = document.getElementById('sankalpam-list');
  if (list) {
    const tag = document.createElement('span');
    tag.className = 'sankalpam-tag';
    tag.innerHTML = `🪔 <em>"${text}"</em>`;
    list.prepend(tag);
  }

  if (!state.diyaLit) toggleDiya();
  else playTempleBell();

  input.value = '';
  showToast("🙏 Sacred Sankalpam recorded in today's collective prayer circle.");
}

// ==========================================================================
// 7. Interactive Vedic Kundali Calculator
// ==========================================================================
function calculateKundali(e) {
  e.preventDefault();
  const name = document.getElementById('kundali-name')?.value || 'Seeker';
  const dob = document.getElementById('kundali-dob')?.value;

  if (!dob) {
    showToast("⚠️ Please enter your date of birth");
    return;
  }

  playTempleBell();
  const birthDate = new Date(dob);
  const day = birthDate.getDate();
  const month = birthDate.getMonth();

  const rasis = [
    { name: "Mesha (Aries)", lord: "Mars (Sevvai)", deity: "Lord Murugan", stone: "Red Coral" },
    { name: "Vrishabha (Taurus)", lord: "Venus (Sukran)", deity: "Goddess Mahalakshmi", stone: "Diamond / White Zircon" },
    { name: "Mithuna (Gemini)", lord: "Mercury (Budhan)", deity: "Lord Maha Vishnu", stone: "Emerald" },
    { name: "Kataka (Cancer)", lord: "Moon (Chandran)", deity: "Goddess Parvathi", stone: "Natural Pearl" },
    { name: "Simha (Leo)", lord: "Sun (Suriyan)", deity: "Lord Shiva & Gayatri", stone: "Ruby" },
    { name: "Kanya (Virgo)", lord: "Mercury (Budhan)", deity: "Lord Vishnu", stone: "Emerald" },
    { name: "Tula (Libra)", lord: "Venus (Sukran)", deity: "Goddess Lakshmi", stone: "Diamond" },
    { name: "Vrishchika (Scorpio)", lord: "Mars (Sevvai)", deity: "Lord Murugan & Narasimha", stone: "Red Coral" },
    { name: "Dhanus (Sagittarius)", lord: "Jupiter (Guru)", deity: "Lord Dakshinamurthy", stone: "Yellow Sapphire" },
    { name: "Makara (Capricorn)", lord: "Saturn (Saneeswara)", deity: "Lord Ayyappa & Hanuman", stone: "Blue Sapphire" },
    { name: "Kumbha (Aquarius)", lord: "Saturn (Saneeswara)", deity: "Lord Shiva & Bhairava", stone: "Blue Sapphire" },
    { name: "Meena (Pisces)", lord: "Jupiter (Guru)", deity: "Lord Ranganatha", stone: "Yellow Sapphire" }
  ];

  const calculatedRasi = rasis[(month + Math.floor(day / 3)) % 12];
  const nakshatras = ["Rohini", "Ardra", "Uttara Phalguni", "Swati", "Anuradha", "Shravana", "Revati", "Krittika", "Magha", "Pushya"];
  const calculatedNak = nakshatras[(day + month) % nakshatras.length];

  const resultContainer = document.getElementById('kundali-result');
  if (resultContainer) {
    resultContainer.innerHTML = `
      <div style="border-left: 4px solid var(--secondary-default); padding-left: 1.25rem;">
        <h4 style="font-size: 1.3rem; margin-bottom: 0.5rem; color: var(--primary-default);">
          ✨ Vedic Alignment Profile for ${name}
        </h4>
        <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 1rem; margin-top: 1rem;">
          <div>
            <span style="font-size: 0.8rem; color: var(--text-secondary); text-transform: uppercase;">Moon Rasi:</span>
            <div style="font-size: 1.1rem; font-weight: 700; color: var(--text-primary);">${calculatedRasi.name}</div>
          </div>
          <div>
            <span style="font-size: 0.8rem; color: var(--text-secondary); text-transform: uppercase;">Janma Nakshatra:</span>
            <div style="font-size: 1.1rem; font-weight: 700; color: var(--text-primary);">${calculatedNak} (Pada 2)</div>
          </div>
          <div>
            <span style="font-size: 0.8rem; color: var(--text-secondary); text-transform: uppercase;">Ruling Planetary Lord:</span>
            <div style="font-size: 1.1rem; font-weight: 700; color: var(--secondary-default);">${calculatedRasi.lord}</div>
          </div>
          <div>
            <span style="font-size: 0.8rem; color: var(--text-secondary); text-transform: uppercase;">Ishta Devata:</span>
            <div style="font-size: 1.1rem; font-weight: 700; color: var(--primary-default);">${calculatedRasi.deity}</div>
          </div>
        </div>
        <div style="margin-top: 1.25rem; display: flex; gap: 0.75rem; flex-wrap: wrap;">
          <button class="btn-primary" onclick="openModal('astrologer-modal', '${name}')">
            Consult Astrologer on this Chart
          </button>
          <button class="btn-outline" onclick="openModal('pooja-modal', 'Archana for ${calculatedRasi.deity}')">
            Book Remedy Pooja
          </button>
        </div>
      </div>
    `;
    resultContainer.classList.add('active');
    resultContainer.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }
}

// ==========================================================================
// 8. Interactive Vastu Compass Tool
// ==========================================================================
const vastuDirections = {
  NE: {
    name: "North-East (Ishanya)",
    element: "Water (Jala) / Divine Ether",
    deity: "Lord Shiva / Ishana",
    rules: "Ideal for Puja room, meditation space, study room, and underground water storage. Keep light, spotless and unblocked. Avoid toilets or heavy furniture here."
  },
  E: {
    name: "East (Purva)",
    element: "Sun / Light Energy",
    deity: "Lord Indra / Surya",
    rules: "Great for main entrances, living rooms, and study spaces. Welcomes morning healing solar prana."
  },
  SE: {
    name: "South-East (Agni)",
    element: "Fire (Agni)",
    deity: "Lord Agni Devata",
    rules: "The sacred spot for Kitchen and cooking stove. Electrical panels and generators fit best here. Avoid master bedrooms or water tanks here."
  },
  S: {
    name: "South (Dakshina)",
    element: "Earth / Stability",
    deity: "Lord Yama",
    rules: "Ideal for bedrooms and heavy cupboards. Keep walls thick and elevated compared to North."
  },
  SW: {
    name: "South-West (Niruthi)",
    element: "Earth (Prithvi) / Power",
    deity: "Lord Niruthi",
    rules: "Supreme location for Master Bedroom and head of family. Grants financial stability and leadership. Never place toilets or water tanks here."
  },
  W: {
    name: "West (Paschima)",
    element: "Air & Water",
    deity: "Lord Varuna",
    rules: "Suitable for dining rooms, study rooms, and overhead water tanks. Brings prosperity and social recognition."
  },
  NW: {
    name: "North-West (Vayu)",
    element: "Air (Vayu) / Motion",
    deity: "Lord Vayu",
    rules: "Ideal for guest bedrooms, finished goods storage, vehicles, and unmarried daughters' rooms."
  },
  N: {
    name: "North (Uttara)",
    element: "Water / Wealth",
    deity: "Lord Kubera / Mercury",
    rules: "The direction of cash flow and career growth. Ideal for cash lockers, living room, and spacious open balconies."
  },
  C: {
    name: "Center (Brahmasthan)",
    element: "Cosmic Space (Aakash)",
    deity: "Lord Brahma",
    rules: "The heart of the structure. Must be kept open to the sky or totally uncluttered with zero load-bearing pillars."
  }
};

function selectVastuDirection(dirKey) {
  document.querySelectorAll('.compass-cell').forEach(c => c.classList.remove('active'));
  const activeCell = document.querySelector(`[data-dir="${dirKey}"]`);
  if (activeCell) activeCell.classList.add('active');

  const data = vastuDirections[dirKey];
  const display = document.getElementById('vastu-guidance-card');
  if (display && data) {
    display.innerHTML = `
      <div style="border-left: 4px solid var(--secondary-default); padding-left: 1rem;">
        <span style="display:inline-block; padding: 0.2rem 0.6rem; font-size: 0.75rem; font-weight: 700; border-radius: 9999px; background: var(--secondary-subtle); color: var(--secondary-default); margin-bottom: 0.5rem;">
          ${data.element}
        </span>
        <h4 style="font-size: 1.35rem; color: var(--primary-default); margin-bottom: 0.25rem;">
          ${data.name}
        </h4>
        <p style="font-size: 0.85rem; color: var(--text-secondary); margin-bottom: 0.75rem;">
          <strong>Presiding Deity:</strong> ${data.deity}
        </p>
        <p style="font-size: 0.95rem; line-height: 1.6; color: var(--text-primary);">
          ${data.rules}
        </p>
      </div>
    `;
    playTempleBell();
  }
}

// ==========================================================================
// 9. Sadhana Meditation Timer
// ==========================================================================
function toggleSadhanaTimer(durationMinutes) {
  const btn = document.getElementById('sadhana-start-btn');
  const ring = document.getElementById('sadhana-ring');
  const display = document.getElementById('sadhana-time-display');

  if (state.sadhanaActive) {
    clearInterval(state.sadhanaInterval);
    state.sadhanaActive = false;
    state.sadhanaSecondsLeft = 0;
    if (ring) ring.classList.remove('pulsing');
    if (btn) btn.textContent = "Begin Meditation";
    if (display) display.textContent = "11:00";
    showToast("🙏 Sadhana concluded. Shanti, Shanti, Shanti.");
    return;
  }

  state.sadhanaSecondsLeft = durationMinutes * 60;
  state.sadhanaActive = true;
  if (ring) ring.classList.add('pulsing');
  if (btn) btn.textContent = "Conclude Sadhana";

  playTempleBell();
  if (!state.isOmPlaying) toggleOmChant();

  updateTimerDisplay();

  state.sadhanaInterval = setInterval(() => {
    state.sadhanaSecondsLeft--;
    updateTimerDisplay();
    if (state.sadhanaSecondsLeft <= 0) {
      clearInterval(state.sadhanaInterval);
      state.sadhanaActive = false;
      if (ring) ring.classList.remove('pulsing');
      if (btn) btn.textContent = "Begin Meditation";
      playTempleBell();
      setTimeout(playTempleBell, 800);
      showToast("✨ Dhyana Complete. May inner peace guide your day.");
    }
  }, 1000);
}

function updateTimerDisplay() {
  const display = document.getElementById('sadhana-time-display');
  if (!display) return;
  const m = Math.floor(state.sadhanaSecondsLeft / 60);
  const s = state.sadhanaSecondsLeft % 60;
  display.textContent = `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
}

// ==========================================================================
// 10. Modals & Toast System
// ==========================================================================
function openModal(modalId, contextData) {
  const modal = document.getElementById(modalId);
  if (!modal) return;
  modal.classList.add('open');

  if (modalId === 'pooja-modal' && contextData) {
    const input = document.getElementById('pooja-temple-select');
    if (input) input.value = contextData;
  }
}

function closeModal(modalId) {
  const modal = document.getElementById(modalId);
  if (modal) modal.classList.remove('open');
}

let toastTimeout;
function showToast(message) {
  let toast = document.getElementById('toast-notice');
  if (!toast) {
    toast = document.createElement('div');
    toast.id = 'toast-notice';
    toast.className = 'toast-notice';
    document.body.appendChild(toast);
  }
  toast.innerHTML = `<span>${message}</span>`;
  toast.classList.add('show');
  clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => {
    toast.classList.remove('show');
  }, 4000);
}

function scrollCategoryCards() {
  const track = document.getElementById('category-cards-track');
  if (track) {
    track.scrollBy({ left: 280, behavior: 'smooth' });
  }
}

// ==========================================================================
// 11. Initialization
// ==========================================================================
document.addEventListener('DOMContentLoaded', () => {
  setLanguage(state.lang);
  updateDiyaDisplay();
  selectVastuDirection('NE');
  initSearch();

  // Initialize Home Banner
  selectCategory('home');

  // Event Listeners for Categories Navigation
  document.querySelectorAll('.category-nav-link').forEach(link => {
    link.addEventListener('click', (e) => {
      e.preventDefault();
      const cat = link.getAttribute('data-category');
      selectCategory(cat);
    });
  });

  // Language buttons in Announcement Bar
  document.querySelectorAll('.lang-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const lang = btn.getAttribute('data-lang');
      setLanguage(lang);
    });
  });

  // Modal backdrop click
  document.querySelectorAll('.modal-overlay, .login-modal-overlay').forEach(modal => {
    modal.addEventListener('click', (e) => {
      if (e.target === modal) {
        if (modal.id === 'login-modal') {
          closeLoginModal();
        } else {
          modal.classList.remove('open');
        }
      }
    });
  });

  // Escape key closes devotee login popup cleanly
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      const loginModal = document.getElementById('login-modal');
      if (loginModal && loginModal.classList.contains('open')) {
        closeLoginModal();
      }
    }
  });

  // Wire temporary devotee OTP form & schedule 15-second popup on every unauthenticated visit
  document.getElementById('devotee-login-form')?.addEventListener('submit', handleDevoteeLoginFormSubmit);
  scheduleDevoteeLoginPopup();

  // Diya events
  document.getElementById('diya-flame-trigger')?.addEventListener('click', toggleDiya);
  document.getElementById('sankalpam-form')?.addEventListener('submit', submitSankalpam);
  document.getElementById('kundali-form')?.addEventListener('submit', calculateKundali);
});

// ============================================================================
// EXPERT FILTERING (Find Your Expert)
// ============================================================================
function filterExperts(category) {
  const filterBtns = document.querySelectorAll('.expert-filter-btn');
  const cards = document.querySelectorAll('.expert-card');

  // Update active pill state
  filterBtns.forEach(btn => {
    if (btn.getAttribute('data-filter') === category) {
      btn.classList.add('active');
    } else {
      btn.classList.remove('active');
    }
  });

  // Filter cards with smooth fade
  cards.forEach(card => {
    const cardCat = card.getAttribute('data-expert-cat');
    if (category === 'all' || cardCat === category) {
      card.style.display = 'flex';
      card.style.opacity = '0';
      card.style.transform = 'translateY(10px)';
      requestAnimationFrame(() => {
        card.style.transition = 'opacity 0.35s ease, transform 0.35s ease';
        card.style.opacity = '1';
        card.style.transform = 'translateY(0)';
      });
    } else {
      card.style.display = 'none';
    }
  });
}
window.filterExperts = filterExperts;

// ============================================================================
// DIVINE MODE CARD STYLE CHANGER
// ============================================================================
function setDivineCardMode(mode) {
  const track = document.getElementById('category-cards-track');
  const buttons = document.querySelectorAll('.divine-style-btn');

  // Update button active states
  buttons.forEach(btn => {
    if (btn.getAttribute('data-divine-mode') === mode) {
      btn.classList.add('active');
    } else {
      btn.classList.remove('active');
    }
  });

  if (!track) return;

  // Animate track transition
  track.style.transition = 'opacity 0.2s ease, transform 0.2s ease';
  track.style.opacity = '0.55';
  track.style.transform = 'scale(0.985)';
  
  setTimeout(() => {
    track.classList.remove('divine-style-jharokha', 'divine-style-swarna', 'divine-style-vedic');
    track.classList.add(`divine-style-${mode}`);
    track.style.transition = 'opacity 0.35s ease, transform 0.35s ease';
    track.style.opacity = '1';
    track.style.transform = 'scale(1)';
    
    // Play soft sacred bell harmonic if sound engine available
    if (typeof playTempleBell === 'function') {
      playTempleBell();
    }
  }, 120);
}
window.setDivineCardMode = setDivineCardMode;

// ============================================================================
// ASTROLOGER DIVINE CARD MODE CHANGER
// ============================================================================
function setExpertCardMode(mode) {
  const track = document.getElementById('experts-grid-track');
  const buttons = document.querySelectorAll('.expert-mode-btn');

  // Update button active states
  buttons.forEach(btn => {
    if (btn.getAttribute('data-expert-mode') === mode) {
      btn.classList.add('active');
    } else {
      btn.classList.remove('active');
    }
  });

  if (!track) return;

  // Animate grid transition with soft celestial glow
  track.style.transition = 'opacity 0.2s ease, transform 0.2s ease';
  track.style.opacity = '0.55';
  track.style.transform = 'scale(0.99)';

  setTimeout(() => {
    track.classList.remove('astrologers-mode-swarna', 'astrologers-mode-cosmic', 'astrologers-mode-nadi');
    track.classList.add(`astrologers-mode-${mode}`);
    track.style.transition = 'opacity 0.35s ease, transform 0.35s ease';
    track.style.opacity = '1';
    track.style.transform = 'scale(1)';

    if (typeof playTempleBell === 'function') {
      playTempleBell();
    }
  }, 120);
}
window.setExpertCardMode = setExpertCardMode;

// ============================================================================
// SPIRITUAL TOURISM & PILGRIMAGE FILTERING
// ============================================================================
function filterTourism(category) {
  const filterBtns = document.querySelectorAll('.tourism-filter-btn');
  const cards = document.querySelectorAll('.tourism-dest-card');

  // Update active pill state
  filterBtns.forEach(btn => {
    if (btn.getAttribute('data-filter') === category) {
      btn.classList.add('active');
    } else {
      btn.classList.remove('active');
    }
  });

  // Filter destination cards with smooth fade (supports multi-tag states & categories)
  cards.forEach(card => {
    const cardCats = (card.getAttribute('data-tourism-cat') || '').split(/\s+/);
    const match = category === 'all' || cardCats.includes(category);
    if (match) {
      card.style.display = 'flex';
      card.style.opacity = '0';
      card.style.transform = 'translateY(12px)';
      requestAnimationFrame(() => {
        card.style.transition = 'opacity 0.45s ease, transform 0.45s ease';
        card.style.opacity = '1';
        card.style.transform = 'translateY(0)';
      });
    } else {
      card.style.display = 'none';
    }
  });
}
window.filterTourism = filterTourism;

// ============================================================================
// DEVOTIONAL PRODUCTS & CART MANAGEMENT
// ============================================================================
let devotionalCart = [];

try {
  const savedCart = localStorage.getItem('sanvaya_devotional_cart');
  if (savedCart) {
    devotionalCart = JSON.parse(savedCart);
  }
} catch (e) {
  devotionalCart = [];
}

function updateCartUI() {
  const badge = document.getElementById('cart-counter-badge');
  const totalCount = devotionalCart.length;

  if (badge) {
    badge.textContent = totalCount;
    if (totalCount > 0) {
      badge.style.display = 'flex';
      badge.classList.remove('cart-badge-bounce');
      void badge.offsetWidth;
      badge.classList.add('cart-badge-bounce');
    } else {
      badge.textContent = '0';
    }
  }

  const itemsContainer = document.getElementById('cart-modal-items');
  const subtotalEl = document.getElementById('cart-subtotal-val');
  const totalEl = document.getElementById('cart-total-val');

  if (itemsContainer) {
    if (devotionalCart.length === 0) {
      itemsContainer.innerHTML = `
        <div style="text-align: center; padding: 2rem 1rem; color: var(--text-secondary);">
          <div style="font-size: 2.5rem; margin-bottom: 0.5rem;">🛍️</div>
          <p style="font-weight: 600; color: var(--text-primary); margin-bottom: 0.35rem;">Your sacred cart is empty</p>
          <p style="font-size: 0.85rem;">Add temple pujas, sacred malas, and devotional essentials below.</p>
        </div>
      `;
      if (subtotalEl) subtotalEl.textContent = '₹0';
      if (totalEl) totalEl.textContent = '₹0';
    } else {
      let subtotal = 0;
      let html = '';
      devotionalCart.forEach((item, idx) => {
        subtotal += Number(item.price) || 0;
        html += `
          <div style="display: flex; align-items: center; justify-content: space-between; padding: 0.75rem 0.5rem; border-bottom: 1px solid var(--border-subtle); gap: 0.75rem;">
            <div style="display: flex; align-items: center; gap: 0.65rem;">
              <span style="font-size: 1.2rem;">🪔</span>
              <div>
                <div style="font-weight: 700; font-size: 0.88rem; color: var(--text-primary);">${item.name}</div>
                <div style="font-size: 0.75rem; color: #16A34A;">✓ Date set on WhatsApp • Sanctified</div>
              </div>
            </div>
            <div style="display: flex; align-items: center; gap: 0.75rem;">
              <span style="font-weight: 700; font-size: 0.95rem; color: var(--primary-default);">₹${Number(item.price).toLocaleString()}</span>
              <button onclick="removeFromCart(${idx})" title="Remove item" style="background: none; border: none; color: #DC2626; cursor: pointer; font-size: 1.2rem; line-height: 1; padding: 0.2rem 0.4rem;">&times;</button>
            </div>
          </div>
        `;
      });
      itemsContainer.innerHTML = html;
      if (subtotalEl) subtotalEl.textContent = '₹' + subtotal.toLocaleString();
      if (totalEl) totalEl.textContent = '₹' + subtotal.toLocaleString();
    }
  }

  try {
    localStorage.setItem('sanvaya_devotional_cart', JSON.stringify(devotionalCart));
  } catch (e) {}
}

function addToCart(productName, price) {
  devotionalCart.push({
    name: productName,
    price: price,
    id: Date.now() + Math.random()
  });

  updateCartUI();

  if (typeof playTempleBell === 'function') {
    playTempleBell();
  }

  if (typeof showToast === 'function') {
    showToast(`Added ${productName} (₹${Number(price).toLocaleString()}) to cart! 🛍️`, 'success');
  }
}
window.addToCart = addToCart;

function removeFromCart(index) {
  if (index >= 0 && index < devotionalCart.length) {
    const removed = devotionalCart.splice(index, 1)[0];
    updateCartUI();
    if (typeof showToast === 'function' && removed) {
      showToast(`Removed ${removed.name} from cart`, 'info');
    }
  }
}
window.removeFromCart = removeFromCart;

function clearDevotionalCart() {
  devotionalCart = [];
  updateCartUI();
  if (typeof showToast === 'function') {
    showToast('Devotional cart cleared', 'info');
  }
}
window.clearDevotionalCart = clearDevotionalCart;

function openCartModal() {
  updateCartUI();
  const modal = document.getElementById('cart-modal');
  if (modal) {
    modal.classList.add('open');
  }
}
window.openCartModal = openCartModal;

function closeCartModal() {
  const modal = document.getElementById('cart-modal');
  if (modal) {
    modal.classList.remove('open');
  }
}
window.closeCartModal = closeCartModal;

function proceedToCheckout() {
  if (devotionalCart.length === 0) {
    if (typeof showToast === 'function') {
      showToast('Please add items to your devotional cart first! 🛍️', 'info');
    }
    return;
  }
  closeCartModal();
  let total = devotionalCart.reduce((sum, item) => sum + (Number(item.price) || 0), 0);
  if (typeof showToast === 'function') {
    showToast(`Sacred Order confirmed! Total: ₹${total.toLocaleString()}. Booking details sent to WhatsApp. 🪔`, 'success');
  }
  if (typeof playTempleBell === 'function') {
    playTempleBell();
  }
  clearDevotionalCart();
}
window.proceedToCheckout = proceedToCheckout;

function scrollProductCards() {
  const track = document.getElementById('products-cards-track');
  if (!track) return;
  const cardWidth = 290;
  const maxScroll = track.scrollWidth - track.clientWidth;
  if (track.scrollLeft >= maxScroll - 20) {
    track.scrollTo({ left: 0, behavior: 'smooth' });
  } else {
    track.scrollBy({ left: cardWidth * 1.5, behavior: 'smooth' });
  }
}
window.scrollProductCards = scrollProductCards;

// Initialize cart on load
document.addEventListener('DOMContentLoaded', () => {
  updateCartUI();
});






// ============================================================================
// VEDIC JOTHIDAM TICKET INTAKE & PUBLIC API WORKFLOW (STEP 4)
// ============================================================================
let activeJothidamTicket = null;
const jothidamFormState = {
  isSubmitting: false,
  idempotencyKey: null
};

async function submitJothidamTicket(e) {
  if (e) e.preventDefault();
  if (jothidamFormState.isSubmitting) return;

  const feedbackEl = document.getElementById('jot-form-feedback');
  const submitBtn = document.getElementById('jot-submit-btn');
  clearPublicFormFeedback(feedbackEl);

  const name = document.getElementById('jot-name')?.value.trim() || '';
  const countryCode = document.getElementById('jot-country-code')?.value.trim() || '+91';
  const rawPhone = document.getElementById('jot-phone')?.value.trim() || '';
  const email = document.getElementById('jot-email')?.value.trim() || '';
  const dob = document.getElementById('jot-dob')?.value || '';
  const time = document.getElementById('jot-time')?.value || '';
  const place = document.getElementById('jot-place')?.value.trim() || '';
  const consultationType = document.getElementById('jot-consultation-type')?.value.trim() || 'Janma Jathagam & Horoscope';
  const langRadio = document.querySelector('input[name="jot-lang"]:checked');
  const languageLabel = langRadio ? langRadio.value : 'Tamil';
  const preferredLanguage = mapLanguageLabelToCode(languageLabel);
  const description = document.getElementById('jot-desc')?.value.trim() || '';

  if (name.length < 2) {
    setPublicFormFeedback(feedbackEl, 'Please enter your full name (at least 2 characters).', 'error');
    return;
  }

  const normalizedPhone = normalizeInternationalPhone(countryCode, rawPhone);
  if (!normalizedPhone) {
    setPublicFormFeedback(
      feedbackEl,
      'Please enter a valid international phone number (e.g., +91 98765 43210 or +44 7700 900123).',
      'error'
    );
    return;
  }

  if (email && !isValidEmailAddress(email)) {
    setPublicFormFeedback(feedbackEl, 'Please enter a valid email address or leave it blank.', 'error');
    return;
  }

  if (!dob) {
    setPublicFormFeedback(feedbackEl, 'Please select your Date of Birth.', 'error');
    return;
  }

  if (place.length < 2) {
    setPublicFormFeedback(feedbackEl, 'Please enter your Place of Birth.', 'error');
    return;
  }

  if (!jothidamFormState.idempotencyKey) {
    jothidamFormState.idempotencyKey = generateClientIdempotencyKey('jot');
  }

  const payload = {
    serviceSlug: 'astrology',
    guestFullName: name,
    guestPhoneE164: normalizedPhone,
    ...(email ? { guestEmail: email } : {}),
    preferredLanguage,
    ...(description ? { message: description } : {}),
    astrologyDetails: {
      consultationType,
      birthDate: dob,
      ...(time ? { birthTime: time } : {}),
      birthPlace: place,
      ...(description ? { requestDescription: description } : {})
    }
  };

  jothidamFormState.isSubmitting = true;
  if (submitBtn) {
    submitBtn.disabled = true;
    submitBtn.dataset.originalHtml = submitBtn.dataset.originalHtml || submitBtn.innerHTML;
    submitBtn.innerHTML = '<span>⏳</span> Submitting Jothidam Enquiry...';
  }

  try {
    const result = await submitPublicEnquiryApi(payload, jothidamFormState.idempotencyKey);
    const confirmation = result.data;
    const submittedDate = confirmation.submittedAt
      ? new Date(confirmation.submittedAt).toLocaleString('en-IN')
      : new Date().toLocaleString('en-IN');

    activeJothidamTicket = {
      ticketId: confirmation.referenceCode,
      devoteeName: name,
      phone: normalizedPhone,
      email: email || 'Not provided',
      dob,
      time: time || 'Not provided',
      place,
      consultationType,
      language: languageLabel,
      description: description || 'General Horoscope & Vedic Guidance',
      createdAt: submittedDate,
      status: confirmation.status || 'NEW'
    };

    savePublicEnquiryReceipt({
      referenceCode: confirmation.referenceCode,
      serviceSlug: confirmation.serviceSlug || 'astrology',
      serviceName: confirmation.serviceName || 'Astrology',
      status: confirmation.status || 'NEW',
      submittedAt: confirmation.submittedAt || new Date().toISOString()
    });

    const modalTicketIdEl = document.getElementById('modal-ticket-id');
    if (modalTicketIdEl) modalTicketIdEl.textContent = confirmation.referenceCode;

    const detailsContainer = document.getElementById('modal-ticket-details');
    if (detailsContainer) {
      detailsContainer.innerHTML = `
        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 0.6rem 1rem; font-size: 0.85rem;">
          <div><strong style="color:var(--text-secondary);">Devotee Name:</strong> ${escapeHtml(activeJothidamTicket.devoteeName)}</div>
          <div><strong style="color:var(--text-secondary);">Phone:</strong> ${escapeHtml(activeJothidamTicket.phone)}</div>
          <div><strong style="color:var(--text-secondary);">Consultation:</strong> ${escapeHtml(activeJothidamTicket.consultationType)}</div>
          <div><strong style="color:var(--text-secondary);">Report Language:</strong> ${escapeHtml(activeJothidamTicket.language)}</div>
          <div><strong style="color:var(--text-secondary);">Date of Birth:</strong> ${escapeHtml(activeJothidamTicket.dob)}</div>
          <div><strong style="color:var(--text-secondary);">Time of Birth:</strong> ${escapeHtml(activeJothidamTicket.time)}</div>
          <div style="grid-column: 1 / -1;"><strong style="color:var(--text-secondary);">Place of Birth:</strong> ${escapeHtml(activeJothidamTicket.place)}</div>
          <div style="grid-column: 1 / -1; border-top: 1px dashed var(--border-subtle); padding-top: 0.5rem; margin-top: 0.2rem;">
            <strong style="color:var(--text-secondary);">Specific Query:</strong> ${escapeHtml(activeJothidamTicket.description)}
          </div>
        </div>
      `;
    }

    const modal = document.getElementById('jothidam-ticket-modal');
    if (modal) modal.classList.add('open');

    if (typeof playTempleBell === 'function') playTempleBell();
    if (typeof showToast === 'function') {
      showToast(
        confirmation.duplicate
          ? `Your enquiry was already received (Reference: ${confirmation.referenceCode}).`
          : `Enquiry ${confirmation.referenceCode} submitted! Our Astrology team has received your request.`,
        'success'
      );
    }

    const form = document.getElementById('jothidam-intake-form');
    if (form) form.reset();
    jothidamFormState.idempotencyKey = null;
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Unable to submit your enquiry right now. Please try again.';
    setPublicFormFeedback(feedbackEl, message, 'error');
    if (typeof showToast === 'function') {
      showToast(message, 'warning');
    }
  } finally {
    jothidamFormState.isSubmitting = false;
    if (submitBtn) {
      submitBtn.disabled = false;
      submitBtn.innerHTML = submitBtn.dataset.originalHtml || '<span>🪔</span> Raise Jothidam Ticket';
    }
  }
}
window.submitJothidamTicket = submitJothidamTicket;

function closeJothidamTicketModal() {
  const modal = document.getElementById('jothidam-ticket-modal');
  if (modal) modal.classList.remove('open');
}
window.closeJothidamTicketModal = closeJothidamTicketModal;

function copyTicketNumber() {
  const ticketId = activeJothidamTicket ? activeJothidamTicket.ticketId : (document.getElementById('modal-ticket-id')?.textContent || '');
  if (ticketId && navigator.clipboard) {
    navigator.clipboard.writeText(ticketId).then(() => {
      if (typeof showToast === 'function') showToast('Ticket ID ' + ticketId + ' copied to clipboard! 📋', 'info');
    }).catch(() => {
      prompt('Copy your Sacred Ticket ID:', ticketId);
    });
  } else if (ticketId) {
    prompt('Copy your Sacred Ticket ID:', ticketId);
  }
}
window.copyTicketNumber = copyTicketNumber;

function downloadTicketSummary() {
  if (!activeJothidamTicket) return;
  const content = `==================================================
DIVINE BHARAT - VEDIC JOTHIDAM ENQUIRY CONFIRMATION
==================================================
Reference ID      : ${activeJothidamTicket.ticketId}
Date Logged       : ${activeJothidamTicket.createdAt}
Devotee Name      : ${activeJothidamTicket.devoteeName}
Contact Phone     : ${activeJothidamTicket.phone}
Date of Birth     : ${activeJothidamTicket.dob}
Time of Birth     : ${activeJothidamTicket.time}
Place of Birth    : ${activeJothidamTicket.place}
Report Language   : ${activeJothidamTicket.language}
Life Area / Query : ${activeJothidamTicket.description}
--------------------------------------------------
STATUS
[✓] Enquiry Logged & Reference Issued (${activeJothidamTicket.status})
[•] Assigned to Divine Bharat Astrology Team for Review
--------------------------------------------------
Please retain your reference ID for follow-up communication
with the Divine Bharat team (namaste@divinebharat.in).
==================================================`;

  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `${activeJothidamTicket.ticketId}_Jothidam_Receipt.txt`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  if (typeof showToast === 'function') {
    showToast('Sacred Ticket Receipt downloaded! 📜', 'success');
  }
}
window.downloadTicketSummary = downloadTicketSummary;

function trackExistingTicket() {
  const input = document.getElementById('track-ticket-input');
  const box = document.getElementById('quick-ticket-status-box');
  if (!input || !box) return;

  const query = input.value.trim().toUpperCase();
  if (!query) {
    if (typeof showToast === 'function') showToast('Please enter your enquiry reference ID (e.g. DB-AST-2026-A1B2C3).', 'warning');
    return;
  }

  box.style.display = 'block';

  let match = null;
  try {
    const receipts = JSON.parse(sessionStorage.getItem('divine_bharat_recent_enquiries') || '[]');
    match = receipts.find((item) => String(item.referenceCode || '').toUpperCase() === query);
  } catch (e) {}

  if (match) {
    const submittedText = match.submittedAt ? new Date(match.submittedAt).toLocaleString('en-IN') : 'Recently';
    box.innerHTML = `
      <div style="color: #0E4D3B; font-weight: 700; margin-bottom: 0.3rem;">✓ Receipt Found: ${escapeHtml(match.referenceCode)}</div>
      <div><strong>Service:</strong> ${escapeHtml(match.serviceName || 'Astrology')} &nbsp;|&nbsp; <strong>Status:</strong> ${escapeHtml(match.status || 'NEW')}</div>
      <div style="font-size: 0.78rem; color: #4D5E52; margin-top: 0.25rem;">Submitted: ${escapeHtml(submittedText)}. Our team will contact you with updates.</div>
    `;
  } else {
    box.innerHTML = `
      <div style="color: #92400E; font-weight: 700; margin-bottom: 0.25rem;">Reference Not Found in This Browser Session</div>
      <div style="font-size: 0.8rem; color: #4D5E52;">
        For your privacy, birth details and enquiry records are not publicly searchable. Please keep your reference code (<strong>${escapeHtml(query)}</strong>) handy when speaking with our team (namaste@divinebharat.in).
      </div>
    `;
  }
}
window.trackExistingTicket = trackExistingTicket;


// ============================================================================
// DYNAMIC 3-POSTER SACRED HERO CAROUSEL CONTROLLER (5.5s Serene Auto-Advance)
// ============================================================================
let currentHeroSlide = 0;
const HERO_INTERVAL_MS = 5500;
let heroSlideTimer = null;

function showHeroSlide(index) {
  const slides = document.querySelectorAll('.hero-slide');
  const tabs = document.querySelectorAll('.poster-tab-btn');
  if (!slides.length) return;

  const total = slides.length;
  currentHeroSlide = (index + total) % total;

  slides.forEach((slide, idx) => {
    slide.classList.toggle('active', idx === currentHeroSlide);
  });

  tabs.forEach((tab, idx) => {
    const isActive = idx === currentHeroSlide;
    tab.classList.toggle('active', isActive);
    tab.setAttribute('aria-selected', isActive ? 'true' : 'false');
  });

  resetHeroProgressBar();
}

function nextHeroSlide() {
  showHeroSlide(currentHeroSlide + 1);
}
window.nextHeroSlide = nextHeroSlide;

function prevHeroSlide() {
  showHeroSlide(currentHeroSlide - 1);
}
window.prevHeroSlide = prevHeroSlide;

function goToHeroSlide(idx) {
  showHeroSlide(idx);
  startHeroCarousel(); // restart interval on manual click
}
window.goToHeroSlide = goToHeroSlide;

function resetHeroProgressBar() {
  const fills = document.querySelectorAll('.poster-tab-progress-fill');
  fills.forEach((fill, idx) => {
    fill.style.transition = 'none';
    fill.style.width = '0%';
    if (idx === currentHeroSlide) {
      void fill.offsetWidth; // Force CSS reflow
      fill.style.transition = 'width ' + HERO_INTERVAL_MS + 'ms linear';
      fill.style.width = '100%';
    }
  });
}

function startHeroCarousel() {
  stopHeroCarousel();
  const slides = document.querySelectorAll('.hero-slide');
  if (slides.length <= 1) return;
  resetHeroProgressBar();
  heroSlideTimer = setInterval(() => {
    nextHeroSlide();
  }, HERO_INTERVAL_MS);
}

function stopHeroCarousel() {
  if (heroSlideTimer) {
    clearInterval(heroSlideTimer);
    heroSlideTimer = null;
  }
}

function pauseHeroCarousel() {
  stopHeroCarousel();
  const activeFill = document.querySelector('.poster-tab-btn.active .poster-tab-progress-fill');
  if (activeFill) {
    const computedWidth = window.getComputedStyle(activeFill).width;
    activeFill.style.transition = 'none';
    activeFill.style.width = computedWidth;
  }
}
window.pauseHeroCarousel = pauseHeroCarousel;

function resumeHeroCarousel() {
  startHeroCarousel();
}
window.resumeHeroCarousel = resumeHeroCarousel;

// Auto-start hero carousel on DOM load
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', startHeroCarousel);
} else {
  startHeroCarousel();
}


// ============================================================================
// SITE-WIDE CINEMATIC SLOW MOTION SCROLL ENGINE
// ============================================================================
function initScrollAnimations() {
  // Elements to auto-animate on scroll
  const targets = document.querySelectorAll(
    '.scroll-reveal, .divine-cat-card, .divine-crest-header, .category-photo-card, .value-feature-card, .product-devotional-card, .tourism-dest-card, .jothidam-flow-chamber, .jothidam-form-chamber, .section-header, .value-prop-title, .product-section-header'
  );

  targets.forEach((el) => {
    if (!el.classList.contains('scroll-reveal')) {
      el.classList.add('scroll-reveal');
    }
  });

  // Helper to check if element is already in or near viewport
  const isInView = (el, offset = 60) => {
    const rect = el.getBoundingClientRect();
    const windowHeight = window.innerHeight || document.documentElement.clientHeight;
    return rect.top <= windowHeight + offset && rect.bottom >= -offset;
  };

  // Immediate check on initial page load: smoothly reveal elements already in view
  targets.forEach((el, idx) => {
    if (isInView(el, 40)) {
      setTimeout(() => {
        el.classList.add('is-revealed');
      }, (idx % 8) * 60);
    }
  });

  // IntersectionObserver configured for seamless early triggering
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-revealed');
          observer.unobserve(entry.target);
        }
      });
    }, {
      root: null,
      threshold: 0.02, // Triggers immediately as soon as 2% enters
      rootMargin: '0px 0px 80px 0px' // Triggers 80px BEFORE reaching viewport bottom for graceful glide
    });

    targets.forEach(el => {
      if (!el.classList.contains('is-revealed')) {
        observer.observe(el);
      }
    });
  }

  // Passive continuous scroll checker as safety net
  let isScrollTicking = false;
  const onScrollCheck = () => {
    targets.forEach(el => {
      if (!el.classList.contains('is-revealed') && isInView(el, 80)) {
        el.classList.add('is-revealed');
      }
    });
    isScrollTicking = false;
  };

  // Scroll Progress & Back to Top Toggle
  const progressBar = document.getElementById('site-scroll-progress');
  const backToTopBtn = document.getElementById('scroll-to-top-btn');

  window.addEventListener('scroll', () => {
    const scrollTop = window.scrollY || document.documentElement.scrollTop;
    const scrollHeight = document.documentElement.scrollHeight - window.innerHeight;
    
    if (progressBar && scrollHeight > 0) {
      const scrollPct = Math.min(100, Math.max(0, (scrollTop / scrollHeight) * 100));
      progressBar.style.width = scrollPct + '%';
    }

    if (backToTopBtn) {
      if (scrollTop > 350) {
        backToTopBtn.classList.add('is-active');
      } else {
        backToTopBtn.classList.remove('is-active');
      }
    }

    if (!isScrollTicking) {
      requestAnimationFrame(onScrollCheck);
      isScrollTicking = true;
    }
  }, { passive: true });
}

// Attach to DOM load
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initScrollAnimations);
} else {
  initScrollAnimations();
}


// ============================================================================
// SPIRITUAL MODE ATMOSPHERE & FLOATING GOLDEN DIYA PARTICLES CANVAS
// ============================================================================
let spiritualModeEnabled = localStorage.getItem('divine_spiritual_mode') !== 'false';
let sacredParticles = [];
let sacredAnimFrameId = null;

function applySpiritualModeState() {
  const body = document.body;
  const toggleBtn = document.getElementById('spiritual-mode-toggle');
  const label = document.getElementById('spiritual-mode-label');

  if (spiritualModeEnabled) {
    body.classList.add('spiritual-mode');
    if (toggleBtn) toggleBtn.classList.add('active');
    if (label) label.textContent = 'Spiritual Mode: ON';
    startSacredCanvas();
  } else {
    body.classList.remove('spiritual-mode');
    if (toggleBtn) toggleBtn.classList.remove('active');
    if (label) label.textContent = 'Spiritual Mode: OFF';
    stopSacredCanvas();
  }
}

function toggleSpiritualMode() {
  spiritualModeEnabled = !spiritualModeEnabled;
  localStorage.setItem('divine_spiritual_mode', spiritualModeEnabled ? 'true' : 'false');
  applySpiritualModeState();

  if (spiritualModeEnabled) {
    if (typeof playTempleBell === 'function') playTempleBell();
    if (typeof showToast === 'function') showToast('🪔 Spiritual Mode activated — sacred golden aura & serenity enabled.');
  } else {
    if (typeof showToast === 'function') showToast('✨ Spiritual Mode paused.');
  }
}
window.toggleSpiritualMode = toggleSpiritualMode;

function startSacredCanvas() {
  const canvas = document.getElementById('sacred-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const resize = () => {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
  };
  resize();
  window.addEventListener('resize', resize);

  if (sacredParticles.length === 0) {
    const count = Math.min(48, Math.floor(window.innerWidth / 30));
    const palette = [
      'rgba(224, 99, 15, ',   // Sacred Saffron
      'rgba(242, 159, 61, ',  // Warm Diya Gold
      'rgba(217, 96, 18, ',   // Deep Saffron
      'rgba(14, 77, 59, '     // Subtle Temple Green Spark
    ];
    for (let i = 0; i < count; i++) {
      sacredParticles.push({
        x: Math.random() * canvas.width,
        y: Math.random() * canvas.height,
        r: 1.3 + Math.random() * 2.8,
        vx: (Math.random() - 0.5) * 0.22,
        vy: -(0.16 + Math.random() * 0.34),
        alpha: 0.14 + Math.random() * 0.36,
        phase: Math.random() * Math.PI * 2,
        color: palette[i % palette.length]
      });
    }
  }

  const render = () => {
    if (!spiritualModeEnabled) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    for (const p of sacredParticles) {
      p.phase += 0.015;
      p.x += p.vx + Math.sin(p.phase) * 0.18;
      p.y += p.vy;

      if (p.y < -10) {
        p.y = canvas.height + 10;
        p.x = Math.random() * canvas.width;
      }
      if (p.x < -10) p.x = canvas.width + 10;
      if (p.x > canvas.width + 10) p.x = -10;

      const glowAlpha = Math.max(0.06, p.alpha + Math.sin(p.phase * 1.4) * 0.14);

      const grad = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r * 3.2);
      grad.addColorStop(0, p.color + glowAlpha.toFixed(2) + ')');
      grad.addColorStop(1, p.color + '0)');

      ctx.beginPath();
      ctx.fillStyle = grad;
      ctx.arc(p.x, p.y, p.r * 3.2, 0, Math.PI * 2);
      ctx.fill();
    }

    sacredAnimFrameId = requestAnimationFrame(render);
  };

  stopSacredCanvas();
  sacredAnimFrameId = requestAnimationFrame(render);
}

function stopSacredCanvas() {
  if (sacredAnimFrameId) {
    cancelAnimationFrame(sacredAnimFrameId);
    sacredAnimFrameId = null;
  }
  const canvas = document.getElementById('sacred-canvas');
  if (canvas) {
    const ctx = canvas.getContext('2d');
    if (ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
  }
}

// ============================================================================
// DIVINE BHARAT 18 CATEGORIES DETAIL MODAL EXPLORER
// ============================================================================
const DIVINE_CATEGORIES_DATA = {
  'siddha-ayurvedha': {
    badge: '🌿 06 • SIDDHA & AYURVEDHA',
    title: 'Siddha and Ayurvedha',
    desc: 'Ancient Tamil Siddha rejuvenation therapies, Prakriti dosha consultations, classical herbal formulations, and sattvic holistic wellness guided by certified Vaidyas.',
    highlights: [
      '✓ Personalized Vata-Pitta-Kapha & Siddha Nadi diagnosis',
      '✓ Authentic herbal Kashayams, Lehyams & pure Ayurvedic formulations',
      '✓ Seasonal Dinacharya & Ritucharya sattvic lifestyle plans'
    ],
    ctaLabel: 'Book Vaidya Consultation',
    ctaAction: () => { closeModal('category-detail-modal'); openModal('astrologer-modal'); }
  },
  'sound-healing': {
    badge: '🔔 07 • SOUND, PRANIC & REIKI',
    title: 'Sound, Pranic, Reiki Healing',
    desc: 'Restore energetic balance and deep inner stillness through Tibetan singing bowl sound baths, 432Hz Vedic frequency immersion, Pranic chakra cleansing, and Reiki alignment.',
    highlights: [
      '✓ Guided Tibetan bowl & 432Hz Nada Yoga sound therapy',
      '✓ Distant & in-person Pranic and Reiki chakra balancing',
      '✓ Stress dissolution, restful sleep & subtle-body rejuvenation'
    ],
    ctaLabel: 'Activate 432Hz Om Resonance',
    ctaAction: () => { closeModal('category-detail-modal'); if (typeof toggleOmChant === 'function') toggleOmChant(); }
  },
  'mantras-chanting': {
    badge: 'ॐ 08 • MANTRAS & CHANTING',
    title: 'Mantras and Chanting',
    desc: 'Authentic Vedic Gayatri, Rudram-Chamakam, Lalita Sahasranamam, Vishnu Sahasranamam, and daily Stotra chanting circles led by traditional Ghana Pathis.',
    highlights: [
      '✓ Clear Swara-accurate Sanskrit, Tamil & Hindi mantra recitals',
      '✓ Daily Sankalpam Japa trackers & auspicious Muhurtham alerts',
      '✓ Group Sahasranamam Parayanam & Ekadashi chanting sessions'
    ],
    ctaLabel: 'Listen to Sacred Chants',
    ctaAction: () => { closeModal('category-detail-modal'); if (typeof playTempleBell === 'function') playTempleBell(); if (typeof showToast === 'function') showToast('ॐ Sacred Mantra Chanting Library opened!'); }
  },
  'education-academy': {
    badge: '📚 10 • SPIRITUAL ACADEMY',
    title: 'Education and Spiritual Academy',
    desc: 'Structured online Gurukulam courses in Bhagavad Gita, Upanishads, Sanskrit, Tamil Thirumurai, Jyotisha fundamentals, and Agamic temple heritage for all ages.',
    highlights: [
      '✓ Live Acharya-led cohorts with certified completion scrolls',
      '✓ Bala Samskara courses for children & youth cultural grounding',
      '✓ Self-paced Vedic philosophy, Sanskrit & Jyotisha tracks'
    ],
    ctaLabel: 'Enroll in Academy',
    ctaAction: () => { closeModal('category-detail-modal'); openLoginModal('devotee'); }
  },
  'know-spiritual': {
    badge: '✨ 11 • KNOW THE SPIRITUAL',
    title: 'Know the Spiritual',
    desc: 'Clear, accessible wisdom explaining the science behind Sanatana traditions — from temple architecture and mudras to karma, dharma, festivals, and inner contemplation.',
    highlights: [
      '✓ Illustrated guides to sacred festivals, vratams & daily rituals',
      '✓ Scientific & philosophical meaning of Vedic symbols and mudras',
      '✓ Curated Q&A insights from revered Acharyas and scholars'
    ],
    ctaLabel: 'Explore Sacred Wisdom',
    ctaAction: () => { closeModal('category-detail-modal'); showToast('📖 Opening Know the Spiritual wisdom articles...'); }
  },
  'culture-teachings': {
    badge: '💃 12 • CULTURE & TRADITIONS',
    title: 'Culture and Traditional Teachings',
    desc: 'Celebrate Bharat’s timeless living heritage — Bharatanatyam, Carnatic & Hindustani arts, Kolam/Rangoli traditions, temple festivals, and Guru-Shishya teachings.',
    highlights: [
      '✓ Classical Bharatanatyam & Natyashastra workshops',
      '✓ Regional temple Utsav calendars & cultural showcases',
      '✓ Preserving ancestral family Samskaras and traditional arts'
    ],
    ctaLabel: 'Join Cultural Circle',
    ctaAction: () => { closeModal('category-detail-modal'); openLoginModal('devotee'); }
  },
  'heritage-history': {
    badge: '🏛️ 13 • HERITAGE HISTORY',
    title: 'Heritage History',
    desc: 'Journey through 2,000+ years of Chola, Pandya, Pallava, Vijayanagara, and pan-Indian temple architecture, decoded stone inscriptions, and Sthala Puranam archives.',
    highlights: [
      '✓ Translated Grantha, Tamil & Sanskrit temple inscriptions',
      '✓ Sacred geometry & Vimana mysteries of ancient Bharat',
      '✓ Curated heritage walks with historians and Agamic guides'
    ],
    ctaLabel: 'Explore Temple Heritage Tours',
    ctaAction: () => { closeModal('category-detail-modal'); document.getElementById('spiritual-tourism')?.scrollIntoView({ behavior: 'smooth' }); }
  },
  'sanatana-media': {
    badge: '🎬 15 • SANATANA MEDIA',
    title: 'Sanatana Media',
    desc: 'High-definition documentaries on sacred Kshetras, animated Puranic stories for families, live temple Utsav broadcasts, and inspiring discourses from spiritual masters.',
    highlights: [
      '✓ Original 4K documentaries on India’s living temples & saints',
      '✓ Daily Pravachanam, satsang series & family epics',
      '✓ Live festival darshan streams from renowned shrines'
    ],
    ctaLabel: 'Watch Sanatana Media',
    ctaAction: () => { closeModal('category-detail-modal'); showToast('🎬 Launching Sanatana Media sacred showcase...'); }
  },
  'divine-fm': {
    badge: '📻 16 • DIVINE FM',
    title: 'Divine FM',
    desc: '24/7 uninterrupted spiritual radio broadcasting Suprabhatam at dawn, sacred Stotras, temple Nadaswaram, Bhagavad Gita reflections, and evening Sandhya chants.',
    highlights: [
      '✓ 24x7 ad-free devotional broadcast tuned to the time of day',
      '✓ Dedicated Tamil, Sanskrit & Hindi spiritual channels',
      '✓ Instant 432Hz ambient resonance mode for home & meditation'
    ],
    ctaLabel: 'Tune In Now (432Hz Ambience)',
    ctaAction: () => { closeModal('category-detail-modal'); if (typeof toggleOmChant === 'function') toggleOmChant(); }
  },
  'spiritual-music': {
    badge: '🎵 17 • SPIRITUAL MUSIC',
    title: 'Spiritual Music',
    desc: 'Soul-stirring Veena, Flute, Tabla, Carnatic Kritis, Bhajans, Abhangs, Thevaram, and Tiruppugazh compositions crafted to elevate devotion and calm the mind.',
    highlights: [
      '✓ Classical ragas for morning, noon, twilight & deep sleep',
      '✓ Sacred Bhajans, Thevaram, Divya Prabandham & Kirtans',
      '✓ Curated devotional playlists for pooja room & yoga practice'
    ],
    ctaLabel: 'Play Devotional Soundscape',
    ctaAction: () => { closeModal('category-detail-modal'); if (typeof playTempleBell === 'function') playTempleBell(); if (typeof showToast === 'function') showToast('🎵 Playing Divine Bharat Spiritual Music collection...'); }
  },
  'yoga-wellness': {
    badge: '🧘 03 • YOGA, WELLNESS & LIFESTYLE',
    title: 'Yoga, Wellness, Meditation & Lifestyle',
    desc: 'Classical Hatha Yoga, Pranayama breathwork, Dhyana meditation, and balanced Vedic lifestyle routines to nurture vitality, mental clarity, and inner peace.',
    highlights: [
      '✓ Daily sunrise yoga & guided pranayama cycles',
      '✓ Himalayan & Arunachala meditation retreat enrollments',
      '✓ Holistic sattvic lifestyle & sleep harmony plans'
    ],
    ctaLabel: 'Explore Yoga & Meditation Retreats',
    ctaAction: () => { closeModal('category-detail-modal'); document.getElementById('spiritual-tourism')?.scrollIntoView({ behavior: 'smooth' }); }
  }
};

function openCategoryDetail(catKey) {
  const info = DIVINE_CATEGORIES_DATA[catKey];
  if (!info) return;

  const badgeEl = document.getElementById('cat-modal-badge');
  const titleEl = document.getElementById('cat-modal-title');
  const descEl = document.getElementById('cat-modal-desc');
  const listEl = document.getElementById('cat-modal-highlights');
  const primaryBtn = document.getElementById('cat-modal-primary-btn');
  const enquireBtn = document.getElementById('cat-modal-enquire-btn');

  if (badgeEl) badgeEl.textContent = info.badge;
  if (titleEl) titleEl.textContent = info.title;
  if (descEl) descEl.textContent = info.desc;
  if (listEl) {
    listEl.innerHTML = info.highlights.map(item => `<li>${escapeHtml(item)}</li>`).join('');
  }
  if (primaryBtn) {
    primaryBtn.innerHTML = `<span>🪔</span> ${escapeHtml(info.ctaLabel)}`;
    primaryBtn.onclick = info.ctaAction;
  }
  if (enquireBtn) {
    const mappedSlug = CATEGORY_TO_OFFICIAL_SERVICE_SLUG[catKey] || '';
    enquireBtn.onclick = () => {
      closeModal('category-detail-modal');
      openServiceEnquiryModal(mappedSlug);
    };
  }

  if (typeof playTempleBell === 'function') playTempleBell();
  openModal('category-detail-modal');
}
window.openCategoryDetail = openCategoryDetail;

// Initialize Spiritual Mode on Load
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', applySpiritualModeState);
} else {
  applySpiritualModeState();
}


// ============================================================================
// SHOP BY CATEGORY — active state + feedback
// ============================================================================
function selectShopCategory(key, label, el) {
  document.querySelectorAll('.shop-cat-item').forEach(btn => btn.classList.remove('active'));
  if (el) el.classList.add('active');

  const cards = document.querySelectorAll('.store-product-card');
  let visibleCount = 0;
  cards.forEach(card => {
    const cats = (card.getAttribute('data-shop-cat') || '').split(/\s+/);
    const show = key === 'all' || cats.includes(key);
    card.style.display = show ? 'flex' : 'none';
    if (show) visibleCount++;
  });

  const track = document.getElementById('products-cards-track');
  if (track) track.scrollTo({ left: 0, behavior: 'smooth' });

  if (typeof showToast === 'function') {
    showToast(key === 'all' ? '🛍️ Showing all devotional products' : '🪔 ' + label + ' (' + visibleCount + ' items)');
  }
}
window.selectShopCategory = selectShopCategory;


// ============================================================================
// MOST ASKED QUESTIONS (FAQ ACCORDION)
// ============================================================================
function toggleFaqItem(triggerBtn) {
  const item = triggerBtn.closest('.divine-faq-item');
  if (!item) return;
  const isAlreadyOpen = item.classList.contains('open');

  document.querySelectorAll('.divine-faq-item').forEach(el => {
    el.classList.remove('open');
    const btn = el.querySelector('.divine-faq-trigger');
    if (btn) btn.setAttribute('aria-expanded', 'false');
  });

  if (!isAlreadyOpen) {
    item.classList.add('open');
    triggerBtn.setAttribute('aria-expanded', 'true');
  }
}
window.toggleFaqItem = toggleFaqItem;


// ============================================================================
// TOP DEALS CAROUSEL & WISHLIST TOGGLE
// ============================================================================
function scrollTopDeals(direction) {
  const track = document.getElementById('top-deals-track');
  if (!track) return;
  const step = Math.max(280, track.clientWidth * 0.65);
  track.scrollBy({ left: direction * step, behavior: 'smooth' });
}
window.scrollTopDeals = scrollTopDeals;

function toggleDealWishlist(btn, itemName) {
  if (!btn) return;
  const wished = btn.classList.toggle('wished');
  btn.textContent = wished ? '♥' : '♡';
  if (typeof showToast === 'function') {
    showToast(wished ? '❤️ Saved "' + itemName + '" to your Sacred Wishlist' : 'Removed "' + itemName + '" from Wishlist');
  }
}
window.toggleDealWishlist = toggleDealWishlist;


// ============================================================================
// JOTHIDAM SACRED TRIO CARD SELECTOR
// ============================================================================
function selectJothidamPillar(pillarName, el) {
  document.querySelectorAll('.jothidam-trio-card').forEach(card => card.classList.remove('active'));
  if (el) el.classList.add('active');

  const consultationInput = document.getElementById('jot-consultation-type');
  if (consultationInput) {
    consultationInput.value = pillarName;
  }

  const descField = document.getElementById('jot-desc');
  if (descField) {
    descField.placeholder = `Selected: ${pillarName} — add any specific question (career, marriage, dosha, remedies)...`;
  }

  const formCard = document.getElementById('jothidam-form-card');
  if (formCard) {
    formCard.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }
  if (typeof playTempleBell === 'function') playTempleBell();
  if (typeof showToast === 'function') {
    showToast(`✨ ${pillarName} selected — enter your birth details below`, 'info');
  }
}
window.selectJothidamPillar = selectJothidamPillar;


// ============================================================================
// STEP 4 — PUBLIC SERVICE DIRECTORY & UNIFIED ENQUIRY API INTEGRATION
// Connects public website forms cleanly to /api/v1/public/* without secrets.
// ============================================================================
const CATEGORY_TO_OFFICIAL_SERVICE_SLUG = {
  astrology: 'astrology',
  'yoga-wellness': 'yoga-wellness',
  'temple-tour': 'temple-tour-pilgrimage',
  'siddha-ayurvedha': 'siddha-ayurveda',
  'sound-healing': 'healing',
  'mantras-chanting': 'mantras-chanting',
  'education-academy': 'spiritual-academy-traditional-teaching',
  'heritage-history': 'sanatana-media-heritage-history',
  'sanatana-media': 'sanatana-media-heritage-history',
  'divine-fm': 'divine-fm',
  'divine-store': 'divine-store',
  'pooja-rituals': 'pooja-ritual-services'
};

const OFFICIAL_SERVICE_ICONS = {
  astrology: `<svg viewBox="0 0 80 80" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><circle cx="40" cy="40" r="33" fill="#FFF3DC" stroke="#D96012" stroke-width="2.6"/><circle cx="40" cy="40" r="24" fill="#FDE6C0" stroke="#D96012" stroke-width="1.6"/><circle cx="40" cy="40" r="11" fill="#E0630F"/><circle cx="40" cy="40" r="7" fill="#F7B74E"/><g stroke="#C84B09" stroke-width="1.4"><line x1="40" y1="7" x2="40" y2="16"/><line x1="40" y1="64" x2="40" y2="73"/><line x1="7" y1="40" x2="16" y2="40"/><line x1="64" y1="40" x2="73" y2="40"/><line x1="16.6" y1="16.6" x2="23" y2="23"/><line x1="57" y1="57" x2="63.4" y2="63.4"/><line x1="63.4" y1="16.6" x2="57" y2="23"/><line x1="23" y1="57" x2="16.6" y2="63.4"/></g><circle cx="40" cy="11.5" r="2" fill="#0E4D3B"/><circle cx="68.5" cy="40" r="2" fill="#0E4D3B"/><circle cx="40" cy="68.5" r="2" fill="#0E4D3B"/><circle cx="11.5" cy="40" r="2" fill="#0E4D3B"/></svg>`,
  'yoga-wellness': `<svg viewBox="0 0 80 80" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><path d="M40 12 C47 22 49 36 40 50 C31 36 33 22 40 12Z" fill="#F5A642"/><path d="M40 50 C26 42 20 28 24 17 C33 22 40 34 40 50Z" fill="#E8741E"/><path d="M40 50 C54 42 60 28 56 17 C47 22 40 34 40 50Z" fill="#E8741E"/><path d="M40 54 C22 52 13 40 13 28 C23 31 33 40 40 54Z" fill="#D96012"/><path d="M40 54 C58 52 67 40 67 28 C57 31 47 40 40 54Z" fill="#D96012"/><circle cx="40" cy="27" r="5.5" fill="#0E4D3B"/><path d="M40 34 C35 34 32 38 30 44 L23 50 C21.5 51.2 22.5 53.5 24.5 53.5 L33 51 L33 56 L22 58 C18 59 18 63 23 63 L57 63 C62 63 62 59 58 58 L47 56 L47 51 L55.5 53.5 C57.5 53.5 58.5 51.2 57 50 L50 44 C48 38 45 34 40 34Z" fill="#0E4D3B"/></svg>`,
  'temple-tour-pilgrimage': `<svg viewBox="0 0 80 80" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><path d="M8 68 C26 60 54 60 72 68 C54 64 26 64 8 68Z" fill="#0E4D3B"/><circle cx="35" cy="12" r="2" fill="#E0630F"/><circle cx="40" cy="10" r="2.4" fill="#E0630F"/><circle cx="45" cy="12" r="2" fill="#E0630F"/><path d="M32 15 L48 15 L50 22 L30 22 Z" fill="#E0630F"/><path d="M28 24 L52 24 L54 32 L26 32 Z" fill="#D96012"/><path d="M25 34 L55 34 L57 43 L23 43 Z" fill="#E8741E"/><path d="M22 45 L58 45 L60 63 L20 63 Z" fill="#C84B09"/><path d="M35 63 V51 C35 48 45 48 45 51 V63 Z" fill="#0E4D3B"/></svg>`,
  'siddha-ayurveda': `<svg viewBox="0 0 80 80" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><path d="M33 41 C24 34 21 21 26 12 C34 18 39 29 36 41Z" fill="#0E4D3B"/><path d="M30 42 C18 40 12 31 12 22 C20 25 28 32 32 42Z" fill="#176B53"/><path d="M47 42 L59 17 C60.5 14 64.5 16 63 19 L52 44 Z" fill="#C84B09"/><path d="M20 41 H60 C60 56 51 64 40 64 C29 64 20 56 20 41Z" fill="#E0630F"/><rect x="18" y="38" width="44" height="5" rx="2.5" fill="#F29F3D"/><rect x="29" y="63" width="22" height="4" rx="2" fill="#B84708"/></svg>`,
  healing: `<svg viewBox="0 0 80 80" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><path d="M22 36 C22 25 46 25 46 36" stroke="#D96012" stroke-width="1.6" fill="none"/><path d="M16 36 C16 18 52 18 52 36" stroke="#E8741E" stroke-width="1.5" fill="none"/><line x1="36" y1="44" x2="50" y2="33" stroke="#C84B09" stroke-width="3.2" stroke-linecap="round"/><path d="M17 42 H51 C51 54 43 60 34 60 C25 60 17 54 17 42Z" fill="#0E4D3B"/><ellipse cx="34" cy="42" rx="17" ry="4" fill="#F29F3D"/><path d="M62 24 C63.5 24 64.5 25 64.5 27 V38 H66 V22 C66 20.5 68.5 20.5 68.5 22 V38 H70 V25 C70 23.5 72.5 23.5 72.5 25 V44 C72.5 52 68 57 63 57 C58.5 57 55.5 52 55.5 46 V35 C55.5 33.5 58 33.5 58 35 V42 H59.5 V27 C59.5 25 60.5 24 62 24Z" fill="#E0630F"/></svg>`,
  'mantras-chanting': `<svg viewBox="0 0 80 80" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><g stroke="#E8741E" stroke-width="1.6" stroke-linecap="round"><line x1="40" y1="6" x2="40" y2="14"/><line x1="40" y1="66" x2="40" y2="74"/><line x1="6" y1="40" x2="14" y2="40"/><line x1="66" y1="40" x2="74" y2="40"/><line x1="16" y1="16" x2="22" y2="22"/><line x1="58" y1="58" x2="64" y2="64"/><line x1="64" y1="16" x2="58" y2="22"/><line x1="22" y1="58" x2="16" y2="64"/></g><circle cx="40" cy="40" r="24" fill="#FDE6C0"/><circle cx="40" cy="40" r="20" fill="#E0630F"/><text x="40" y="50" text-anchor="middle" font-family="serif" font-weight="800" font-size="28" fill="#FFF8EC">ॐ</text></svg>`,
  'spiritual-academy-traditional-teaching': `<svg viewBox="0 0 80 80" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><polygon points="40,12 64,22 40,32 16,22" fill="#0E4D3B"/><path d="M26 27 V35 C26 38 32 41 40 41 C48 41 54 38 54 35 V27 L40 33 Z" fill="#13614B"/><path d="M12 63 L17 44 C26 42 35 45 40 50 C45 45 54 42 63 44 L68 63 C57 60 46 62 40 67 C34 62 23 60 12 63Z" fill="#0E4D3B"/><path d="M16 59 L20 42 C28 40 35 43 40 48 C45 43 52 40 60 42 L64 59 C55 57 46 59 40 63 C34 59 25 57 16 59Z" fill="#F29F3D"/><path d="M21 56 L24 41 C30 40 36 42 40 47 C44 42 50 40 56 41 L59 56 C52 54 45 56 40 60 C35 56 28 54 21 56Z" fill="#FFF8EC"/></svg>`,
  'sanatana-media-heritage-history': `<svg viewBox="0 0 80 80" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><path d="M40 11 L47 22 H33 Z" fill="#D96012"/><path d="M30 22 H50 L54 34 H26 Z" fill="#E0630F"/><path d="M21 34 H59 L63 47 H17 Z" fill="#C84B09"/><rect x="14" y="47" width="52" height="17" rx="2" fill="#E8741E"/><rect x="20" y="51" width="5" height="13" rx="2" fill="#FFF3DC"/><rect x="30" y="51" width="5" height="13" rx="2" fill="#FFF3DC"/><path d="M37 64 V52 C37 49 43 49 43 52 V64 Z" fill="#0E4D3B"/><rect x="45" y="51" width="5" height="13" rx="2" fill="#FFF3DC"/><rect x="55" y="51" width="5" height="13" rx="2" fill="#FFF3DC"/><path d="M8 67 H72 C65 62 56 62 52 65 C44 63 36 63 28 65 C24 62 15 62 8 67Z" fill="#0E4D3B"/></svg>`,
  'divine-fm': `<svg viewBox="0 0 80 80" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><path d="M44 21 C47 17 55 17 58 21" stroke="#E0630F" stroke-width="2" stroke-linecap="round" fill="none"/><path d="M40 17 C45 11 57 11 62 17" stroke="#F29F3D" stroke-width="1.8" stroke-linecap="round" fill="none"/><line x1="51" y1="22" x2="51" y2="30" stroke="#0E4D3B" stroke-width="2.2"/><rect x="14" y="29" width="52" height="35" rx="6" fill="#0E4D3B"/><rect x="19" y="34" width="42" height="9" rx="2.5" fill="#FFF3DC"/><line x1="23" y1="38.5" x2="57" y2="38.5" stroke="#E0630F" stroke-width="1.8"/><circle cx="54" cy="54" r="6" fill="#E0630F" stroke="#FFF3DC" stroke-width="1.8"/><path d="M18 67 H62" stroke="#E0630F" stroke-width="3" stroke-linecap="round"/></svg>`,
  'divine-store': `<svg viewBox="0 0 80 80" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><path d="M31 28 V20 C31 14 49 14 49 20 V28" stroke="#C84B09" stroke-width="3" stroke-linecap="round" fill="none"/><path d="M23 26 H57 L60 61 C60 64 57.5 66 54.5 66 H25.5 C22.5 66 20 64 20 61 Z" fill="#E0630F"/><text x="40" y="54" text-anchor="middle" font-family="serif" font-weight="800" font-size="25" fill="#FFF8EC">ॐ</text><path d="M38 68 C25 66 15 58 11 45 C22 50 31 58 38 68Z" fill="#0E4D3B"/><path d="M42 68 C55 66 65 58 69 45 C58 50 49 58 42 68Z" fill="#0E4D3B"/></svg>`,
  'pooja-ritual-services': `<svg viewBox="0 0 80 80" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><circle cx="40" cy="20" r="12" fill="#FDE6C0" opacity="0.7"/><path d="M40 8 C45 16 46 23 40 28 C34 23 35 16 40 8Z" fill="#E0630F"/><path d="M25 32 H55 C52 38 47 41 40 41 C33 41 28 38 25 32Z" fill="#C84B09"/><rect x="37" y="40" width="6" height="16" rx="2" fill="#D96012"/><path d="M28 57 H52 L55 63 H25 Z" fill="#B84708"/><path d="M14 63 C20 57 26 59 29 65 C22 67 17 66 14 63Z" fill="#0E4D3B"/><path d="M66 63 C60 57 54 59 51 65 C58 67 63 66 66 63Z" fill="#0E4D3B"/></svg>`
};

const publicServicesState = {
  loaded: false,
  loading: false,
  error: null,
  services: []
};

const publicEnquiryModalState = {
  isSubmitting: false,
  idempotencyKey: null,
  lastReferenceCode: ''
};

const poojaFormState = {
  isSubmitting: false,
  idempotencyKey: null
};

const astroModalFormState = {
  isSubmitting: false,
  idempotencyKey: null
};

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getPublicApiBaseUrl() {
  if (typeof window.DIVINE_BHARAT_API_BASE === 'string' && window.DIVINE_BHARAT_API_BASE.trim()) {
    return window.DIVINE_BHARAT_API_BASE.trim().replace(/\/+$/, '');
  }
  const meta = document.querySelector('meta[name="divine-bharat-api-base"]');
  const metaUrl = meta?.getAttribute('content')?.trim();
  if (metaUrl) {
    return metaUrl.replace(/\/+$/, '');
  }
  const host = window.location.hostname;
  const port = window.location.port;
  if ((host === 'localhost' || host === '127.0.0.1') && port !== '4000') {
    return `http://${host}:4000/api/v1`;
  }
  return '/api/v1';
}

function mapLanguageLabelToCode(label) {
  const normalized = String(label || '').trim().toUpperCase();
  if (normalized === 'TAMIL' || normalized === 'TA') return 'TA';
  if (normalized === 'HINDI' || normalized === 'HI') return 'HI';
  return 'EN';
}

function isValidEmailAddress(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function normalizeInternationalPhone(countryCodeInput, rawNumberInput) {
  const raw = String(rawNumberInput || '').trim();
  if (!raw) return null;

  let candidate = '';
  if (raw.startsWith('+')) {
    candidate = '+' + raw.slice(1).replace(/\D/g, '');
  } else {
    const cleanCodeDigits = String(countryCodeInput || '+91').replace(/\D/g, '') || '91';
    const cleanPhoneDigits = raw.replace(/\D/g, '').replace(/^0+/, '');
    candidate = `+${cleanCodeDigits}${cleanPhoneDigits}`;
  }

  return /^\+[1-9][0-9]{6,14}$/.test(candidate) ? candidate : null;
}

function generateClientIdempotencyKey(prefix) {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
}

function setPublicFormFeedback(el, message, type) {
  if (!el) return;
  el.textContent = message;
  el.className = `public-form-feedback is-${type || 'error'}`;
  el.hidden = false;
}

function clearPublicFormFeedback(el) {
  if (!el) return;
  el.textContent = '';
  el.hidden = true;
}

function savePublicEnquiryReceipt(receipt) {
  try {
    const existing = JSON.parse(sessionStorage.getItem('divine_bharat_recent_enquiries') || '[]');
    const filtered = existing.filter((item) => item.referenceCode !== receipt.referenceCode);
    filtered.unshift(receipt);
    sessionStorage.setItem('divine_bharat_recent_enquiries', JSON.stringify(filtered.slice(0, 20)));
  } catch (err) {}
}

function extractApiErrorMessage(payload, status) {
  if (payload && payload.error) {
    if (Array.isArray(payload.error.details) && payload.error.details.length > 0) {
      const firstIssue = payload.error.details[0];
      if (firstIssue && firstIssue.message) {
        return firstIssue.message;
      }
    }
    if (payload.error.message) {
      return payload.error.message;
    }
  }
  if (status === 429) {
    return 'Too many requests right now. Please wait a few minutes and try again.';
  }
  if (status === 413) {
    return 'Your enquiry message is too large. Please shorten your description and try again.';
  }
  return 'We could not submit your enquiry right now. Please check your connection and try again.';
}

async function submitPublicEnquiryApi(payload, idempotencyKey) {
  const url = `${getPublicApiBaseUrl()}/public/enquiries`;
  let response;
  try {
    response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : {})
      },
      body: JSON.stringify(payload)
    });
  } catch (_networkErr) {
    throw new Error(
      'Unable to reach the Divine Bharat server. Please check your internet connection and try again.'
    );
  }

  let parsed = null;
  try {
    parsed = await response.json();
  } catch (_jsonErr) {
    parsed = null;
  }

  if (!response.ok) {
    throw new Error(extractApiErrorMessage(parsed, response.status));
  }

  if (!parsed || !parsed.data || !parsed.data.referenceCode) {
    throw new Error('Unexpected response from server. Please try submitting again.');
  }

  return parsed;
}

function getSafeExternalPath(pathValue) {
  if (typeof pathValue !== 'string') return null;
  const trimmed = pathValue.trim();
  if (!trimmed.startsWith('/') || trimmed.startsWith('//') || trimmed.includes('..')) {
    return null;
  }
  return trimmed.slice(1);
}

function deduplicateServicesBySlug(rawServices) {
  if (!Array.isArray(rawServices)) return [];
  const seen = new Map();
  for (const svc of rawServices) {
    if (!svc || typeof svc.slug !== 'string') continue;
    const normalizedSlug = svc.slug.trim().toLowerCase();
    if (!normalizedSlug || seen.has(normalizedSlug)) continue;
    seen.set(normalizedSlug, svc);
  }
  return Array.from(seen.values()).sort(
    (a, b) => (Number(a.displayOrder) || 999) - (Number(b.displayOrder) || 999)
  );
}

function renderOfficialServicesDirectory() {
  const featuredSection = document.getElementById('r1-functional-section');
  const featuredGrid = document.getElementById('r1-functional-grid');
  const grid = document.getElementById('official-services-grid');
  const statusBox = document.getElementById('official-services-status');
  if (!grid) return;

  if (publicServicesState.loading) {
    if (statusBox) statusBox.hidden = true;
    if (featuredSection) featuredSection.hidden = true;
    if (featuredGrid) featuredGrid.innerHTML = '';
    grid.innerHTML = '<div class="official-services-loading">Loading official Divine Bharat services...</div>';
    return;
  }

  if (publicServicesState.error) {
    if (featuredSection) featuredSection.hidden = true;
    if (featuredGrid) featuredGrid.innerHTML = '';
    if (statusBox) {
      statusBox.hidden = false;
      statusBox.innerHTML = `
        <span>${escapeHtml(publicServicesState.error)}</span>
        <button type="button" class="simple-tracker-btn" onclick="loadPublicServices(true);">Retry</button>
      `;
    }
    grid.innerHTML =
      '<div class="official-services-loading">Live service list is currently unavailable. Please start the backend API or retry above.</div>';
    return;
  }

  if (statusBox) statusBox.hidden = true;

  const uniqueServices = deduplicateServicesBySlug(publicServicesState.services);
  if (!uniqueServices.length) {
    if (featuredSection) featuredSection.hidden = true;
    if (featuredGrid) featuredGrid.innerHTML = '';
    grid.innerHTML = '<div class="official-services-loading">No public services are currently listed.</div>';
    return;
  }

  const functionalServices = uniqueServices.filter((svc) => Boolean(svc.isFunctionalRelease1));
  const otherServices = uniqueServices.filter((svc) => !svc.isFunctionalRelease1);

  const renderCard = (svc, isAvailableNow) => {
    const iconSvg =
      OFFICIAL_SERVICE_ICONS[svc.slug] ||
      (isAvailableNow ? OFFICIAL_SERVICE_ICONS.astrology : OFFICIAL_SERVICE_ICONS['pooja-ritual-services']);

    let actionRowHtml = '';
    if (svc.enquiryEnabled) {
      if (isAvailableNow && svc.slug === 'astrology') {
        actionRowHtml = `
          <div class="official-service-actions">
            <button type="button" class="official-service-action is-primary" onclick="document.getElementById('jothidam-portal')?.scrollIntoView({ behavior: 'smooth' });"><span>Explore Service</span><span class="action-arrow" aria-hidden="true">→</span></button>
          </div>`;
      } else if (isAvailableNow) {
        actionRowHtml = `
          <div class="official-service-actions">
            <button type="button" class="official-service-action is-primary" onclick="focusCommonEnquiryService('${escapeHtml(svc.slug)}');"><span>Explore Service</span><span class="action-arrow" aria-hidden="true">→</span></button>
          </div>`;
      } else {
        actionRowHtml = `
          <div class="official-service-actions is-upcoming">
            <span class="service-status-pill status-soon">Launching Soon</span>
            <button type="button" class="official-service-action is-subtle" onclick="openServiceEnquiryModal('${escapeHtml(svc.slug)}');"><span>Enquire</span><span class="action-arrow" aria-hidden="true">→</span></button>
          </div>`;
      }
    } else if (!isAvailableNow) {
      actionRowHtml = `
        <div class="official-service-actions is-upcoming">
          <span class="service-status-pill status-soon">Launching Soon</span>
        </div>`;
    }

    return `
      <article class="official-service-card${isAvailableNow ? ' is-functional' : ''}" role="listitem" data-service-slug="${escapeHtml(svc.slug)}">
        <div class="official-service-body">
          <div class="official-service-icon">${iconSvg}</div>
          <h3 class="official-service-name">${escapeHtml(svc.name)}</h3>
          <p class="official-service-desc">${escapeHtml(svc.shortDescription)}</p>
        </div>
        ${actionRowHtml}
      </article>
    `;
  };

  if (featuredSection && featuredGrid) {
    if (functionalServices.length > 0) {
      featuredSection.hidden = false;
      featuredGrid.innerHTML = functionalServices
        .map((svc) => renderCard(svc, true))
        .join('');
    } else {
      featuredSection.hidden = true;
      featuredGrid.innerHTML = '';
    }
  }

  grid.innerHTML = otherServices
    .map((svc) => renderCard(svc, false))
    .join('');
}

function populateServiceEnquirySelect(selectedSlug) {
  const select = document.getElementById('pub-enq-service');
  if (!select) return;

  const eligible = publicServicesState.services.filter((svc) => svc.enquiryEnabled);
  if (!eligible.length) {
    select.innerHTML = '<option value="">No services currently accepting enquiries</option>';
    updateServiceEnquiryDynamicFields('');
    return;
  }

  select.innerHTML = eligible
    .map((svc) => `<option value="${escapeHtml(svc.slug)}">${escapeHtml(svc.name)}</option>`)
    .join('');

  if (selectedSlug && eligible.some((svc) => svc.slug === selectedSlug)) {
    select.value = selectedSlug;
  } else {
    select.value = eligible[0].slug;
  }

  updateServiceEnquiryDynamicFields(select.value);
}

function updateServiceEnquiryDynamicFields(slug) {
  const astroSection = document.getElementById('pub-enq-astrology-fields');
  const yogaSection = document.getElementById('pub-enq-yoga-fields');
  const standardSection = document.getElementById('pub-enq-standard-fields');
  const introEl = document.getElementById('pub-enq-service-intro');
  const badgeEl = document.getElementById('pub-enq-service-badge');

  const svc = publicServicesState.services.find((item) => item.slug === slug);
  if (introEl && svc) {
    introEl.textContent = svc.introContent || svc.shortDescription || '';
  }
  if (badgeEl && svc) {
    badgeEl.textContent = svc.isFunctionalRelease1
      ? `✨ ${svc.name.toUpperCase()} • RELEASE 1 SERVICE`
      : `✨ ${svc.name.toUpperCase()} • ENQUIRY`;
  }

  const isAstro = slug === 'astrology';
  const isYoga = slug === 'yoga-wellness';

  if (astroSection) astroSection.hidden = !isAstro;
  if (yogaSection) yogaSection.hidden = !isYoga;
  if (standardSection) standardSection.hidden = isAstro || isYoga;
}

async function loadPublicServices(forceReload) {
  if (publicServicesState.loading) return publicServicesState.services;
  if (publicServicesState.loaded && !forceReload) return publicServicesState.services;

  publicServicesState.loading = true;
  publicServicesState.error = null;
  renderOfficialServicesDirectory();

  try {
    const res = await fetch(`${getPublicApiBaseUrl()}/public/services`, {
      method: 'GET',
      headers: { Accept: 'application/json' }
    });
    if (!res.ok) {
      throw new Error(`Service directory returned status ${res.status}`);
    }
    const payload = await res.json();
    publicServicesState.services = deduplicateServicesBySlug(
      Array.isArray(payload?.data) ? payload.data : []
    );
    publicServicesState.loaded = true;
    publicServicesState.error = null;
  } catch (_err) {
    publicServicesState.error =
      'Unable to load the live Divine Bharat service directory. Please ensure the API server is running.';
    publicServicesState.services = [];
  } finally {
    publicServicesState.loading = false;
    renderOfficialServicesDirectory();
    populateServiceEnquirySelect(document.getElementById('pub-enq-service')?.value || '');
    populateHomeEnquirySelect(document.getElementById('home-enq-service')?.value || 'yoga-wellness');
  }

  return publicServicesState.services;
}
window.loadPublicServices = loadPublicServices;

async function openServiceEnquiryModal(preselectedSlug) {
  const modal = document.getElementById('service-enquiry-modal');
  const formContainer = document.getElementById('pub-enq-form-container');
  const confirmContainer = document.getElementById('pub-enq-confirmation');
  const feedbackEl = document.getElementById('pub-enq-feedback');

  if (formContainer) formContainer.hidden = false;
  if (confirmContainer) confirmContainer.hidden = true;
  clearPublicFormFeedback(feedbackEl);
  publicEnquiryModalState.idempotencyKey = null;

  if (modal) modal.classList.add('open');

  if (!publicServicesState.loaded) {
    await loadPublicServices(true);
  }
  populateServiceEnquirySelect(preselectedSlug || '');
  if (preselectedSlug) {
    selectCommonEnquiryService(preselectedSlug);
  }
}
window.openServiceEnquiryModal = openServiceEnquiryModal;

function closeServiceEnquiryModal() {
  const modal = document.getElementById('service-enquiry-modal');
  if (modal) modal.classList.remove('open');
}
window.closeServiceEnquiryModal = closeServiceEnquiryModal;

function resetServiceEnquiryModalForAnother() {
  const form = document.getElementById('public-service-enquiry-form');
  const formContainer = document.getElementById('pub-enq-form-container');
  const confirmContainer = document.getElementById('pub-enq-confirmation');
  const feedbackEl = document.getElementById('pub-enq-feedback');
  const currentSlug = document.getElementById('pub-enq-service')?.value || '';

  if (form) form.reset();
  populateServiceEnquirySelect(currentSlug);
  clearPublicFormFeedback(feedbackEl);
  publicEnquiryModalState.idempotencyKey = null;

  if (confirmContainer) confirmContainer.hidden = true;
  if (formContainer) formContainer.hidden = false;
}
window.resetServiceEnquiryModalForAnother = resetServiceEnquiryModalForAnother;

function copyServiceEnquiryRef() {
  const ref = publicEnquiryModalState.lastReferenceCode;
  if (!ref) return;
  if (navigator.clipboard) {
    navigator.clipboard
      .writeText(ref)
      .then(() => {
        if (typeof showToast === 'function') showToast(`Reference ${ref} copied to clipboard!`, 'info');
      })
      .catch(() => {
        prompt('Copy your Enquiry Reference Number:', ref);
      });
  } else {
    prompt('Copy your Enquiry Reference Number:', ref);
  }
}
window.copyServiceEnquiryRef = copyServiceEnquiryRef;

async function handlePublicServiceEnquirySubmit(e) {
  e.preventDefault();
  if (publicEnquiryModalState.isSubmitting) return;

  const feedbackEl = document.getElementById('pub-enq-feedback');
  const submitBtn = document.getElementById('pub-enq-submit-btn');
  clearPublicFormFeedback(feedbackEl);

  const serviceSlug = document.getElementById('pub-enq-service')?.value.trim() || '';
  const fullName = document.getElementById('pub-enq-name')?.value.trim() || '';
  const countryCode = document.getElementById('pub-enq-country-code')?.value.trim() || '+91';
  const rawPhone = document.getElementById('pub-enq-phone')?.value.trim() || '';
  const email = document.getElementById('pub-enq-email')?.value.trim() || '';
  const preferredLanguage = mapLanguageLabelToCode(
    document.getElementById('pub-enq-lang')?.value || 'EN'
  );

  if (!serviceSlug) {
    setPublicFormFeedback(feedbackEl, 'Please select a service before submitting.', 'error');
    return;
  }
  if (fullName.length < 2) {
    setPublicFormFeedback(feedbackEl, 'Please enter your full name (at least 2 characters).', 'error');
    return;
  }
  const phoneE164 = normalizeInternationalPhone(countryCode, rawPhone);
  if (!phoneE164) {
    setPublicFormFeedback(
      feedbackEl,
      'Please enter a valid international phone number (e.g., +91 98765 43210 or +1 415 555 2671).',
      'error'
    );
    return;
  }
  if (email && !isValidEmailAddress(email)) {
    setPublicFormFeedback(feedbackEl, 'Please enter a valid email address or leave it blank.', 'error');
    return;
  }

  const payload = {
    serviceSlug,
    guestFullName: fullName,
    guestPhoneE164: phoneE164,
    ...(email ? { guestEmail: email } : {}),
    preferredLanguage
  };

  if (serviceSlug === 'astrology') {
    const consultationType = document.getElementById('pub-enq-astro-type')?.value.trim() || '';
    const birthDate = document.getElementById('pub-enq-astro-dob')?.value || '';
    const birthTime = document.getElementById('pub-enq-astro-time')?.value || '';
    const birthPlace = document.getElementById('pub-enq-astro-place')?.value.trim() || '';
    const requestDescription = document.getElementById('pub-enq-astro-desc')?.value.trim() || '';

    if (!birthDate) {
      setPublicFormFeedback(feedbackEl, 'Birth Date is required for Astrology enquiries.', 'error');
      return;
    }
    if (birthPlace.length < 2) {
      setPublicFormFeedback(feedbackEl, 'Birthplace is required for Astrology enquiries.', 'error');
      return;
    }

    if (requestDescription) payload.message = requestDescription;
    payload.astrologyDetails = {
      ...(consultationType ? { consultationType } : {}),
      birthDate,
      ...(birthTime ? { birthTime } : {}),
      birthPlace,
      ...(requestDescription ? { requestDescription } : {})
    };
  } else if (serviceSlug === 'yoga-wellness') {
    const requestedProgram = document.getElementById('pub-enq-yoga-program')?.value.trim() || '';
    const preferredSchedule = document.getElementById('pub-enq-yoga-schedule')?.value.trim() || '';
    const enquiryDescription = document.getElementById('pub-enq-yoga-desc')?.value.trim() || '';

    if (requestedProgram.length < 2) {
      setPublicFormFeedback(feedbackEl, 'Please enter your requested Yoga & Wellness programme.', 'error');
      return;
    }
    if (preferredSchedule.length < 2) {
      setPublicFormFeedback(feedbackEl, 'Please enter your preferred schedule.', 'error');
      return;
    }

    if (enquiryDescription) payload.message = enquiryDescription;
    payload.yogaWellnessDetails = {
      requestedProgram,
      preferredSchedule,
      ...(enquiryDescription ? { enquiryDescription } : {})
    };
  } else {
    const message = document.getElementById('pub-enq-message')?.value.trim() || '';
    if (message.length < 3) {
      setPublicFormFeedback(feedbackEl, 'Please enter a brief enquiry description.', 'error');
      return;
    }
    payload.message = message;
  }

  if (!publicEnquiryModalState.idempotencyKey) {
    publicEnquiryModalState.idempotencyKey = generateClientIdempotencyKey('pub');
  }

  publicEnquiryModalState.isSubmitting = true;
  if (submitBtn) {
    submitBtn.disabled = true;
    submitBtn.dataset.originalHtml = submitBtn.dataset.originalHtml || submitBtn.innerHTML;
    submitBtn.innerHTML = '<span>⏳</span> Submitting...';
  }

  try {
    const result = await submitPublicEnquiryApi(payload, publicEnquiryModalState.idempotencyKey);
    const confirmation = result.data;
    publicEnquiryModalState.lastReferenceCode = confirmation.referenceCode;

    savePublicEnquiryReceipt({
      referenceCode: confirmation.referenceCode,
      serviceSlug: confirmation.serviceSlug,
      serviceName: confirmation.serviceName,
      status: confirmation.status,
      submittedAt: confirmation.submittedAt
    });

    const refEl = document.getElementById('pub-enq-confirm-ref');
    const svcEl = document.getElementById('pub-enq-confirm-service');
    const statusEl = document.getElementById('pub-enq-confirm-status');
    const timeEl = document.getElementById('pub-enq-confirm-time');
    const subEl = document.getElementById('pub-enq-confirm-subtitle');

    if (refEl) refEl.textContent = confirmation.referenceCode;
    if (svcEl) svcEl.textContent = confirmation.serviceName;
    if (statusEl) statusEl.textContent = confirmation.status;
    if (timeEl) {
      timeEl.textContent = confirmation.submittedAt
        ? new Date(confirmation.submittedAt).toLocaleString('en-IN')
        : 'Just now';
    }
    if (subEl) {
      subEl.textContent = confirmation.duplicate
        ? 'Your enquiry was already recorded under the reference number below.'
        : 'Our Divine Bharat team has received your enquiry and will connect with you shortly.';
    }

    const formContainer = document.getElementById('pub-enq-form-container');
    const confirmContainer = document.getElementById('pub-enq-confirmation');
    if (formContainer) formContainer.hidden = true;
    if (confirmContainer) confirmContainer.hidden = false;

    const form = document.getElementById('public-service-enquiry-form');
    if (form) form.reset();
    publicEnquiryModalState.idempotencyKey = null;

    if (typeof playTempleBell === 'function') playTempleBell();
    if (typeof showToast === 'function') {
      showToast(`Enquiry submitted! Reference: ${confirmation.referenceCode}`, 'success');
    }
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Unable to submit enquiry. Please try again.';
    setPublicFormFeedback(feedbackEl, message, 'error');
  } finally {
    publicEnquiryModalState.isSubmitting = false;
    if (submitBtn) {
      submitBtn.disabled = false;
      submitBtn.innerHTML = submitBtn.dataset.originalHtml || '<span>🪔</span> Submit Enquiry';
    }
  }
}

async function handlePoojaModalEnquirySubmit(e) {
  e.preventDefault();
  if (poojaFormState.isSubmitting) return;

  const feedbackEl = document.getElementById('pooja-form-feedback');
  const submitBtn = document.getElementById('pooja-submit-btn');
  clearPublicFormFeedback(feedbackEl);

  const temple = document.getElementById('pooja-temple-select')?.value.trim() || 'Temple Pooja';
  const name = document.getElementById('pooja-devotee-name')?.value.trim() || '';
  const rawPhone = document.getElementById('pooja-phone')?.value.trim() || '';
  const email = document.getElementById('pooja-email')?.value.trim() || '';
  const gotra = document.getElementById('pooja-gotra')?.value.trim() || '';
  const nakshatra = document.getElementById('pooja-nakshatra')?.value.trim() || '';
  const rasi = document.getElementById('pooja-rasi')?.value.trim() || '';
  const sankalpam = document.getElementById('pooja-sankalpam-text')?.value.trim() || '';
  const address = document.getElementById('pooja-address')?.value.trim() || '';

  if (name.length < 2) {
    setPublicFormFeedback(feedbackEl, 'Please enter your full name.', 'error');
    return;
  }
  const phoneE164 = normalizeInternationalPhone('+91', rawPhone);
  if (!phoneE164) {
    setPublicFormFeedback(feedbackEl, 'Please enter a valid international phone number (e.g., +91 98765 43210).', 'error');
    return;
  }
  if (email && !isValidEmailAddress(email)) {
    setPublicFormFeedback(feedbackEl, 'Please enter a valid email address or leave it blank.', 'error');
    return;
  }

  const messageParts = [`Temple / Pooja: ${temple}`];
  if (gotra) messageParts.push(`Gotra: ${gotra}`);
  if (nakshatra) messageParts.push(`Nakshatra: ${nakshatra}`);
  if (rasi) messageParts.push(`Rasi: ${rasi}`);
  if (sankalpam) messageParts.push(`Sankalpam: ${sankalpam}`);
  if (address) messageParts.push(`Address/Notes: ${address}`);

  if (!poojaFormState.idempotencyKey) {
    poojaFormState.idempotencyKey = generateClientIdempotencyKey('pooja');
  }

  poojaFormState.isSubmitting = true;
  if (submitBtn) {
    submitBtn.disabled = true;
    submitBtn.dataset.originalHtml = submitBtn.dataset.originalHtml || submitBtn.innerHTML;
    submitBtn.innerHTML = '<span>⏳</span> Submitting Pooja Enquiry...';
  }

  try {
    const result = await submitPublicEnquiryApi(
      {
        serviceSlug: 'pooja-ritual-services',
        guestFullName: name,
        guestPhoneE164: phoneE164,
        ...(email ? { guestEmail: email } : {}),
        preferredLanguage: mapLanguageLabelToCode(state.lang),
        message: messageParts.join(' | ').slice(0, 2000)
      },
      poojaFormState.idempotencyKey
    );

    const confirmation = result.data;
    savePublicEnquiryReceipt({
      referenceCode: confirmation.referenceCode,
      serviceSlug: confirmation.serviceSlug,
      serviceName: confirmation.serviceName,
      status: confirmation.status,
      submittedAt: confirmation.submittedAt
    });

    const receiptIdEl = document.getElementById('receipt-booking-id');
    const receiptTempleEl = document.getElementById('receipt-temple');
    const receiptDevoteeEl = document.getElementById('receipt-devotee');
    const receiptSankalpamEl = document.getElementById('receipt-sankalpam');
    if (receiptIdEl) receiptIdEl.textContent = confirmation.referenceCode;
    if (receiptTempleEl) receiptTempleEl.textContent = temple;
    if (receiptDevoteeEl) receiptDevoteeEl.textContent = name;
    if (receiptSankalpamEl) receiptSankalpamEl.textContent = sankalpam || 'General Family Wellbeing';

    document.getElementById('pooja-booking-form')?.reset();
    poojaFormState.idempotencyKey = null;
    closeModal('pooja-modal');
    openModal('booking-receipt-modal');

    if (typeof playTempleBell === 'function') playTempleBell();
    if (typeof showToast === 'function') {
      showToast(`Pooja enquiry submitted! Reference: ${confirmation.referenceCode}`, 'success');
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unable to submit Pooja enquiry.';
    setPublicFormFeedback(feedbackEl, message, 'error');
  } finally {
    poojaFormState.isSubmitting = false;
    if (submitBtn) {
      submitBtn.disabled = false;
      submitBtn.innerHTML = submitBtn.dataset.originalHtml || '<span>🪔</span> Submit Pooja &amp; Sankalpam Enquiry';
    }
  }
}

async function handleAstroModalEnquirySubmit(e) {
  e.preventDefault();
  if (astroModalFormState.isSubmitting) return;

  const feedbackEl = document.getElementById('astro-form-feedback');
  const submitBtn = document.getElementById('astro-submit-btn');
  clearPublicFormFeedback(feedbackEl);

  const consultationType = document.getElementById('astro-service-type')?.value.trim() || 'Astrology Consultation';
  const name = document.getElementById('astro-name')?.value.trim() || '';
  const rawPhone = document.getElementById('astro-phone')?.value.trim() || '';
  const email = document.getElementById('astro-email')?.value.trim() || '';
  const dob = document.getElementById('astro-dob')?.value || '';
  const time = document.getElementById('astro-time')?.value || '';
  const place = document.getElementById('astro-place')?.value.trim() || '';
  const notes = document.getElementById('astro-notes')?.value.trim() || '';

  if (name.length < 2) {
    setPublicFormFeedback(feedbackEl, 'Please enter your name.', 'error');
    return;
  }
  const phoneE164 = normalizeInternationalPhone('+91', rawPhone);
  if (!phoneE164) {
    setPublicFormFeedback(feedbackEl, 'Please enter a valid international phone number (e.g., +91 98765 43210).', 'error');
    return;
  }
  if (email && !isValidEmailAddress(email)) {
    setPublicFormFeedback(feedbackEl, 'Please enter a valid email address or leave it blank.', 'error');
    return;
  }
  if (!dob) {
    setPublicFormFeedback(feedbackEl, 'Date of Birth is required.', 'error');
    return;
  }
  if (place.length < 2) {
    setPublicFormFeedback(feedbackEl, 'Place of Birth is required.', 'error');
    return;
  }

  if (!astroModalFormState.idempotencyKey) {
    astroModalFormState.idempotencyKey = generateClientIdempotencyKey('astro');
  }

  astroModalFormState.isSubmitting = true;
  if (submitBtn) {
    submitBtn.disabled = true;
    submitBtn.dataset.originalHtml = submitBtn.dataset.originalHtml || submitBtn.innerHTML;
    submitBtn.innerHTML = '<span>⏳</span> Submitting Astrology Enquiry...';
  }

  try {
    const result = await submitPublicEnquiryApi(
      {
        serviceSlug: 'astrology',
        guestFullName: name,
        guestPhoneE164: phoneE164,
        ...(email ? { guestEmail: email } : {}),
        preferredLanguage: mapLanguageLabelToCode(state.lang),
        ...(notes ? { message: notes } : {}),
        astrologyDetails: {
          consultationType,
          birthDate: dob,
          ...(time ? { birthTime: time } : {}),
          birthPlace: place,
          ...(notes ? { requestDescription: notes } : {})
        }
      },
      astroModalFormState.idempotencyKey
    );

    const confirmation = result.data;
    savePublicEnquiryReceipt({
      referenceCode: confirmation.referenceCode,
      serviceSlug: confirmation.serviceSlug,
      serviceName: confirmation.serviceName,
      status: confirmation.status,
      submittedAt: confirmation.submittedAt
    });

    const modalTicketIdEl = document.getElementById('modal-ticket-id');
    if (modalTicketIdEl) modalTicketIdEl.textContent = confirmation.referenceCode;
    const detailsContainer = document.getElementById('modal-ticket-details');
    if (detailsContainer) {
      detailsContainer.innerHTML = `
        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 0.6rem 1rem; font-size: 0.85rem;">
          <div><strong style="color:var(--text-secondary);">Devotee Name:</strong> ${escapeHtml(name)}</div>
          <div><strong style="color:var(--text-secondary);">Phone:</strong> ${escapeHtml(phoneE164)}</div>
          <div><strong style="color:var(--text-secondary);">Consultation:</strong> ${escapeHtml(consultationType)}</div>
          <div><strong style="color:var(--text-secondary);">Date of Birth:</strong> ${escapeHtml(dob)}</div>
          <div><strong style="color:var(--text-secondary);">Time of Birth:</strong> ${escapeHtml(time || 'Not provided')}</div>
          <div><strong style="color:var(--text-secondary);">Place of Birth:</strong> ${escapeHtml(place)}</div>
        </div>
      `;
    }

    document.getElementById('astro-booking-form')?.reset();
    astroModalFormState.idempotencyKey = null;
    closeModal('astrologer-modal');
    openModal('jothidam-ticket-modal');

    if (typeof playTempleBell === 'function') playTempleBell();
    if (typeof showToast === 'function') {
      showToast(`Astrology enquiry submitted! Reference: ${confirmation.referenceCode}`, 'success');
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unable to submit Astrology enquiry.';
    setPublicFormFeedback(feedbackEl, message, 'error');
  } finally {
    astroModalFormState.isSubmitting = false;
    if (submitBtn) {
      submitBtn.disabled = false;
      submitBtn.innerHTML = submitBtn.dataset.originalHtml || '<span>⭐</span> Submit Astrology Consultation Enquiry';
    }
  }
}

const homeEnquiryFormState = {
  isSubmitting: false,
  idempotencyKey: null,
  lastReferenceCode: ''
};

function populateHomeEnquirySelect(selectedSlug) {
  const select = document.getElementById('home-enq-service');
  if (!select) return;

  const eligible = publicServicesState.services.filter((svc) => svc.enquiryEnabled);
  if (!eligible.length) {
    select.innerHTML = '<option value="">No services currently accepting enquiries</option>';
    updateHomeEnquiryDynamicFields('');
    return;
  }

  select.innerHTML = eligible
    .map((svc) => `<option value="${escapeHtml(svc.slug)}">${escapeHtml(svc.name)}</option>`)
    .join('');

  if (selectedSlug && eligible.some((svc) => svc.slug === selectedSlug)) {
    select.value = selectedSlug;
  } else if (eligible.some((svc) => svc.slug === 'yoga-wellness')) {
    select.value = 'yoga-wellness';
  } else {
    select.value = eligible[0].slug;
  }

  updateHomeEnquiryDynamicFields(select.value);
}

function updateHomeEnquiryDynamicFields(slug) {
  const yogaSection = document.getElementById('home-enq-yoga-fields');
  const astroSection = document.getElementById('home-enq-astrology-fields');
  const standardSection = document.getElementById('home-enq-standard-fields');
  const introEl = document.getElementById('home-enq-service-intro');

  const svc = publicServicesState.services.find((item) => item.slug === slug);
  if (introEl && svc) {
    introEl.textContent = svc.introContent || svc.shortDescription || '';
  }

  const isAstro = slug === 'astrology';
  const isYoga = slug === 'yoga-wellness';

  if (yogaSection) yogaSection.hidden = !isYoga;
  if (astroSection) astroSection.hidden = !isAstro;
  if (standardSection) standardSection.hidden = isAstro || isYoga;
}

function selectCommonEnquiryService(slug) {
  const formWrap = document.getElementById('home-enq-form-wrap');
  const confirmWrap = document.getElementById('home-enq-confirmation');
  if (formWrap) formWrap.hidden = false;
  if (confirmWrap) confirmWrap.hidden = true;
  clearPublicFormFeedback(document.getElementById('home-enq-feedback'));
  homeEnquiryFormState.idempotencyKey = null;

  const select = document.getElementById('home-enq-service');
  if (select && slug) {
    if (Array.from(select.options).some((opt) => opt.value === slug)) {
      select.value = slug;
    }
    updateHomeEnquiryDynamicFields(slug);
  }
}
window.selectCommonEnquiryService = selectCommonEnquiryService;

function focusCommonEnquiryService(slug) {
  selectCommonEnquiryService(slug);
  const section = document.getElementById('common-enquiry');
  if (section) {
    section.scrollIntoView({ behavior: 'smooth' });
  }
}
window.focusCommonEnquiryService = focusCommonEnquiryService;

function resetHomeEnquiryForm() {
  const form = document.getElementById('homepage-enquiry-form');
  const formWrap = document.getElementById('home-enq-form-wrap');
  const confirmWrap = document.getElementById('home-enq-confirmation');
  const currentSlug = document.getElementById('home-enq-service')?.value || 'yoga-wellness';

  if (form) form.reset();
  populateHomeEnquirySelect(currentSlug);
  clearPublicFormFeedback(document.getElementById('home-enq-feedback'));
  homeEnquiryFormState.idempotencyKey = null;

  if (confirmWrap) confirmWrap.hidden = true;
  if (formWrap) formWrap.hidden = false;
}
window.resetHomeEnquiryForm = resetHomeEnquiryForm;

function copyHomeEnquiryRef() {
  const ref = homeEnquiryFormState.lastReferenceCode;
  if (!ref) return;
  if (navigator.clipboard) {
    navigator.clipboard
      .writeText(ref)
      .then(() => {
        if (typeof showToast === 'function') showToast(`Reference ${ref} copied to clipboard!`, 'info');
      })
      .catch(() => {
        prompt('Copy your Enquiry Reference Number:', ref);
      });
  } else {
    prompt('Copy your Enquiry Reference Number:', ref);
  }
}
window.copyHomeEnquiryRef = copyHomeEnquiryRef;

async function handleHomepageEnquirySubmit(e) {
  e.preventDefault();
  if (homeEnquiryFormState.isSubmitting) return;

  const feedbackEl = document.getElementById('home-enq-feedback');
  const submitBtn = document.getElementById('home-enq-submit-btn');
  clearPublicFormFeedback(feedbackEl);

  const serviceSlug = document.getElementById('home-enq-service')?.value.trim() || '';
  const fullName = document.getElementById('home-enq-name')?.value.trim() || '';
  const countryCode = document.getElementById('home-enq-country-code')?.value.trim() || '+91';
  const rawPhone = document.getElementById('home-enq-phone')?.value.trim() || '';
  const email = document.getElementById('home-enq-email')?.value.trim() || '';
  const preferredLanguage = mapLanguageLabelToCode(
    document.getElementById('home-enq-lang')?.value || 'EN'
  );

  if (!serviceSlug) {
    setPublicFormFeedback(feedbackEl, 'Please select an official service before submitting.', 'error');
    return;
  }
  if (fullName.length < 2) {
    setPublicFormFeedback(feedbackEl, 'Please enter your full name (at least 2 characters).', 'error');
    return;
  }
  const phoneE164 = normalizeInternationalPhone(countryCode, rawPhone);
  if (!phoneE164) {
    setPublicFormFeedback(
      feedbackEl,
      'Please enter a valid international phone number (e.g., +91 98765 43210 or +1 415 555 2671).',
      'error'
    );
    return;
  }
  if (email && !isValidEmailAddress(email)) {
    setPublicFormFeedback(feedbackEl, 'Please enter a valid email address or leave it blank.', 'error');
    return;
  }

  const payload = {
    serviceSlug,
    guestFullName: fullName,
    guestPhoneE164: phoneE164,
    ...(email ? { guestEmail: email } : {}),
    preferredLanguage
  };

  if (serviceSlug === 'astrology') {
    const consultationType = document.getElementById('home-enq-astro-type')?.value.trim() || '';
    const birthDate = document.getElementById('home-enq-astro-dob')?.value || '';
    const birthTime = document.getElementById('home-enq-astro-time')?.value || '';
    const birthPlace = document.getElementById('home-enq-astro-place')?.value.trim() || '';
    const requestDescription = document.getElementById('home-enq-astro-desc')?.value.trim() || '';

    if (!birthDate) {
      setPublicFormFeedback(feedbackEl, 'Birth Date is required for Astrology enquiries.', 'error');
      return;
    }
    if (birthPlace.length < 2) {
      setPublicFormFeedback(feedbackEl, 'Birthplace is required for Astrology enquiries.', 'error');
      return;
    }

    if (requestDescription) payload.message = requestDescription;
    payload.astrologyDetails = {
      ...(consultationType ? { consultationType } : {}),
      birthDate,
      ...(birthTime ? { birthTime } : {}),
      birthPlace,
      ...(requestDescription ? { requestDescription } : {})
    };
  } else if (serviceSlug === 'yoga-wellness') {
    const requestedProgram = document.getElementById('home-enq-yoga-program')?.value.trim() || '';
    const preferredSchedule = document.getElementById('home-enq-yoga-schedule')?.value.trim() || '';
    const enquiryDescription = document.getElementById('home-enq-yoga-desc')?.value.trim() || '';

    if (requestedProgram.length < 2) {
      setPublicFormFeedback(feedbackEl, 'Please enter your requested Yoga & Wellness programme.', 'error');
      return;
    }
    if (preferredSchedule.length < 2) {
      setPublicFormFeedback(feedbackEl, 'Please enter your preferred schedule.', 'error');
      return;
    }

    if (enquiryDescription) payload.message = enquiryDescription;
    payload.yogaWellnessDetails = {
      requestedProgram,
      preferredSchedule,
      ...(enquiryDescription ? { enquiryDescription } : {})
    };
  } else {
    const message = document.getElementById('home-enq-message')?.value.trim() || '';
    if (message.length < 3) {
      setPublicFormFeedback(feedbackEl, 'Please enter a brief enquiry description.', 'error');
      return;
    }
    payload.message = message;
  }

  if (!homeEnquiryFormState.idempotencyKey) {
    homeEnquiryFormState.idempotencyKey = generateClientIdempotencyKey('home');
  }

  homeEnquiryFormState.isSubmitting = true;
  if (submitBtn) {
    submitBtn.disabled = true;
    submitBtn.dataset.originalHtml = submitBtn.dataset.originalHtml || submitBtn.innerHTML;
    submitBtn.innerHTML = '<span>⏳</span> Submitting Official Enquiry...';
  }

  try {
    const result = await submitPublicEnquiryApi(payload, homeEnquiryFormState.idempotencyKey);
    const confirmation = result.data;
    homeEnquiryFormState.lastReferenceCode = confirmation.referenceCode;

    savePublicEnquiryReceipt({
      referenceCode: confirmation.referenceCode,
      serviceSlug: confirmation.serviceSlug,
      serviceName: confirmation.serviceName,
      status: confirmation.status,
      submittedAt: confirmation.submittedAt
    });

    const refEl = document.getElementById('home-enq-confirm-ref');
    const svcEl = document.getElementById('home-enq-confirm-service');
    const statusEl = document.getElementById('home-enq-confirm-status');
    const timeEl = document.getElementById('home-enq-confirm-time');
    const subEl = document.getElementById('home-enq-confirm-subtitle');

    if (refEl) refEl.textContent = confirmation.referenceCode;
    if (svcEl) svcEl.textContent = confirmation.serviceName;
    if (statusEl) statusEl.textContent = confirmation.status;
    if (timeEl) {
      timeEl.textContent = confirmation.submittedAt
        ? new Date(confirmation.submittedAt).toLocaleString('en-IN')
        : 'Just now';
    }
    if (subEl) {
      subEl.textContent = confirmation.duplicate
        ? 'Your enquiry was already recorded under the reference number below.'
        : 'Our Divine Bharat team has received your enquiry and will connect with you shortly.';
    }

    const formWrap = document.getElementById('home-enq-form-wrap');
    const confirmWrap = document.getElementById('home-enq-confirmation');
    if (formWrap) formWrap.hidden = true;
    if (confirmWrap) confirmWrap.hidden = false;

    const form = document.getElementById('homepage-enquiry-form');
    if (form) form.reset();
    homeEnquiryFormState.idempotencyKey = null;

    if (typeof playTempleBell === 'function') playTempleBell();
    if (typeof showToast === 'function') {
      showToast(`Enquiry submitted! Reference: ${confirmation.referenceCode}`, 'success');
    }
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Unable to submit enquiry. Please try again.';
    setPublicFormFeedback(feedbackEl, message, 'error');
  } finally {
    homeEnquiryFormState.isSubmitting = false;
    if (submitBtn) {
      submitBtn.disabled = false;
      submitBtn.innerHTML =
        submitBtn.dataset.originalHtml || '<span>🪔</span> Submit Official Service Enquiry';
    }
  }
}

// ============================================================================
// DAILY PANJANGAM PUBLIC WIDGET (RELEASE 1 — LIVE THIRUKANITHA DRIK GANITA)
// Visitor-selected Tamil Nadu city (never silently assumes Chennai), EN + TA
// ============================================================================
const PANJANGAM_STORAGE_LOCATION_KEY = 'divine_bharat_panjangam_location';
const PANJANGAM_STORAGE_LANG_KEY = 'divine_bharat_panjangam_lang';

const PANJANGAM_UI_COPY = {
  en: {
    cityLabel: 'Select City (Tamil Nadu)',
    dateLabel: 'Date (IST)',
    todayBtn: 'Today',
    langLabel: 'Language',
    promptBadge: '📍 Choose Your Location',
    promptTitle: 'Select a Tamil Nadu City to View Daily Panjangam',
    promptNote:
      'Sunrise, sunset, and Panchangam transitions vary by geographic coordinates. Choose Chennai, Coimbatore, Madurai, or Kanyakumari above to load validated daily astronomical timings.',
    loading: 'Loading validated Daily Panjangam…',
    liveBadge: '✓ Verified Thirukanitha · IAE True Lahiri',
    overriddenBadge: '✓ Verified · Editorial Override Active',
    unavailableBadge: '⚠ Daily Panjangam Unavailable',
    unavailableTitle: 'No Validated Panjangam Published for This Date',
    unavailableNote:
      'Divine Bharat never displays fabricated or placeholder astronomical values. Validated daily Panjangam publications are pre-calculated for the active rolling window.',
    backToToday: 'Return to Today (IST)',
    errorBadge: '⚠ Service Temporarily Unreachable',
    errorTitle: 'Unable to Load Daily Panjangam',
    errorNote: 'We could not reach the Daily Panjangam API right now. Please try again shortly.',
    retryBtn: 'Try Again',
    vara: 'Vara (Weekday)',
    sunrise: 'Sunrise',
    sunset: 'Sunset',
    tithi: 'Tithi',
    nakshatra: 'Nakshatra',
    yoga: 'Yoga',
    karana: 'Karana',
    rahuKalam: 'Rahu Kalam',
    yamagandam: 'Yamagandam',
    gulikai: 'Gulikai',
    until: 'Until',
    nextDay: '(next day)',
    alsoActive: 'Next:',
    kalaHint: '1/8th local sunrise–sunset segment (IST)',
    deferredFootnote:
      'Note: Gowri Nalla Neram, traditional Nalla Neram, Tamil solar month, and automatic festival calculations are planned for a later release.'
  },
  ta: {
    cityLabel: 'நகரத்தைத் தேர்ந்தெடுக்கவும் (தமிழ்நாடு)',
    dateLabel: 'தேதி (இந்திய நேரம்)',
    todayBtn: 'இன்று',
    langLabel: 'மொழி',
    promptBadge: '📍 நகரத்தைத் தேர்ந்தெடுக்கவும்',
    promptTitle: 'தினசரி பஞ்சாங்கம் காண தமிழ்நாடு நகரத்தைத் தேர்ந்தெடுக்கவும்',
    promptNote:
      'சூரிய உதயம், அஸ்தமனம் மற்றும் பஞ்சாங்க நேரங்கள் நகரத்திற்கு நகரம் மாறுபடும். சென்னை, கோயம்புத்தூர், மதுரை அல்லது கன்னியாகுமரி நகரத்தைத் தேர்ந்தெடுக்கவும்.',
    loading: 'சரிபார்க்கப்பட்ட தினசரி பஞ்சாங்கம் ஏற்றப்படுகிறது…',
    liveBadge: '✓ திருக்கணிதம் · லஹிரி அயனாம்சம்',
    overriddenBadge: '✓ சரிபார்க்கப்பட்டது · திருத்தக் குறிப்புடன்',
    unavailableBadge: '⚠ பஞ்சாங்கத் தகவல் இல்லை',
    unavailableTitle: 'தேர்ந்தெடுத்த தேதிக்கு சரிபார்க்கப்பட்ட பஞ்சாங்கம் இல்லை',
    unavailableNote:
      'டிவைன் பாரத் போலியான அல்லது உத்தேச பஞ்சாங்க நேரங்களை ஒருபோதும் காட்டாது. நடப்பு காலத்திற்கான சரிபார்க்கப்பட்ட பஞ்சாங்கம் மட்டுமே வெளியிடப்படும்.',
    backToToday: 'இன்றைய தேதிக்குச் செல்லவும்',
    errorBadge: '⚠ சேவை தற்காலிகமாக கிடைக்கவில்லை',
    errorTitle: 'தினசரி பஞ்சாங்கத்தை ஏற்ற முடியவில்லை',
    errorNote: 'தற்போது பஞ்சாங்க சேவையை அணுக முடியவில்லை. சிறிது நேரம் கழித்து மீண்டும் முயற்சிக்கவும்.',
    retryBtn: 'மீண்டும் முயற்சிக்கவும்',
    vara: 'வாரம் (கிழமை)',
    sunrise: 'சூரிய உதயம்',
    sunset: 'சூரிய அஸ்தமனம்',
    tithi: 'திதி',
    nakshatra: 'நட்சத்திரம்',
    yoga: 'யோகம்',
    karana: 'கரணம்',
    rahuKalam: 'ராகு காலம்',
    yamagandam: 'எமகண்டம்',
    gulikai: 'குளிகை',
    until: 'வரை',
    nextDay: '(அடுத்த நாள்)',
    alsoActive: 'தொடர்ந்து:',
    kalaHint: 'உள்ளூர் சூரிய உதயம்–அஸ்தமன 1/8 பகுதி (IST)',
    deferredFootnote:
      'குறிப்பு: கௌரி நல்ல நேரம், பாரம்பரிய நல்ல நேரம், தமிழ் சூரிய மாதம் மற்றும் பண்டிகை கணக்கீடுகள் அடுத்த கட்டத்தில் இணைக்கப்படும்.'
  }
};

const publicPanjangamState = {
  locations: [],
  selectedLocationCode: null,
  selectedDate: '',
  lang: 'en',
  loading: false,
  lastResponse: null,
  lastError: null
};

function getTodayIstDateString() {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Kolkata',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    }).formatToParts(new Date());
    const map = {};
    for (const p of parts) map[p.type] = p.value;
    return `${map.year}-${map.month}-${map.day}`;
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

function renderPanjangamControls() {
  const copy = PANJANGAM_UI_COPY[publicPanjangamState.lang] || PANJANGAM_UI_COPY.en;

  const cityLabelEl = document.getElementById('panjangam-city-label');
  const dateLabelEl = document.getElementById('panjangam-date-label');
  const todayBtnEl = document.getElementById('panjangam-today-btn');
  const langLabelEl = document.getElementById('panjangam-lang-label');

  if (cityLabelEl) cityLabelEl.textContent = copy.cityLabel;
  if (dateLabelEl) dateLabelEl.textContent = copy.dateLabel;
  if (todayBtnEl) todayBtnEl.textContent = copy.todayBtn;
  if (langLabelEl) langLabelEl.textContent = copy.langLabel;

  document.querySelectorAll('.panjangam-lang-btn').forEach((btn) => {
    const isSelected = btn.dataset.panjangamLang === publicPanjangamState.lang;
    btn.classList.toggle('is-active', isSelected);
    btn.setAttribute('aria-pressed', isSelected ? 'true' : 'false');
  });

  const pillsEl = document.getElementById('panjangam-city-pills');
  if (!pillsEl) return;

  if (publicPanjangamState.locations.length === 0) {
    pillsEl.innerHTML = `<span class="panjangam-loading-pill">${escapeHtml(copy.loading)}</span>`;
    return;
  }

  pillsEl.innerHTML = publicPanjangamState.locations
    .map((loc) => {
      const isSelected = publicPanjangamState.selectedLocationCode === loc.code;
      const name = publicPanjangamState.lang === 'ta' ? loc.nameTa : loc.nameEn;
      return `<button type="button" class="panjangam-city-btn${isSelected ? ' is-active' : ''}" data-location-code="${escapeHtml(loc.code)}" aria-pressed="${isSelected ? 'true' : 'false'}">${escapeHtml(name)}</button>`;
    })
    .join('');

  pillsEl.querySelectorAll('.panjangam-city-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const code = btn.dataset.locationCode;
      if (!code) return;
      publicPanjangamState.selectedLocationCode = code;
      try {
        localStorage.setItem(PANJANGAM_STORAGE_LOCATION_KEY, code);
      } catch {}
      renderPanjangamControls();
      loadPublicPanjangamData();
    });
  });
}

function renderLimbTransitionsHtml(limb, lang, copy) {
  if (!limb || !Array.isArray(limb.transitions) || limb.transitions.length <= 1) {
    return '';
  }
  const rest = limb.transitions.slice(1).map((tr) => {
    const name = tr.label?.[lang] || tr.label?.en || '';
    const endSuffix = tr.endsOnNextLocalDate ? ` ${copy.nextDay}` : '';
    return `${escapeHtml(name)} (${copy.until} ${escapeHtml(tr.endsAtLocalHHMM)}${escapeHtml(endSuffix)})`;
  });
  return `<div class="panjangam-transitions-list">${escapeHtml(copy.alsoActive)} ${rest.join(' → ')}</div>`;
}

function renderPanjangamBody() {
  const bodyEl = document.getElementById('panjangam-body');
  const provEl = document.getElementById('panjangam-provenance-text');
  if (!bodyEl) return;

  const lang = publicPanjangamState.lang;
  const copy = PANJANGAM_UI_COPY[lang] || PANJANGAM_UI_COPY.en;

  if (!publicPanjangamState.selectedLocationCode) {
    bodyEl.innerHTML = `
      <div class="panjangam-prompt-state">
        <span class="panjangam-status-badge">${escapeHtml(copy.promptBadge)}</span>
        <h3 class="panjangam-card-title">${escapeHtml(copy.promptTitle)}</h3>
        <p class="panjangam-card-note">${escapeHtml(copy.promptNote)}</p>
      </div>
    `;
    return;
  }

  if (publicPanjangamState.loading) {
    bodyEl.innerHTML = `
      <div class="panjangam-prompt-state">
        <span class="panjangam-status-badge">⏳ ${escapeHtml(copy.loading)}</span>
      </div>
    `;
    return;
  }

  if (publicPanjangamState.lastError) {
    bodyEl.innerHTML = `
      <div class="panjangam-unavailable-state">
        <span class="panjangam-status-badge is-unavailable">${escapeHtml(copy.errorBadge)}</span>
        <h3 class="panjangam-card-title">${escapeHtml(copy.errorTitle)}</h3>
        <p class="panjangam-card-note">${escapeHtml(copy.errorNote)}</p>
        <div style="margin-top:0.85rem;">
          <button type="button" class="panjangam-chip-btn" id="panjangam-retry-btn">${escapeHtml(copy.retryBtn)}</button>
        </div>
      </div>
    `;
    document.getElementById('panjangam-retry-btn')?.addEventListener('click', loadPublicPanjangamData);
    return;
  }

  const res = publicPanjangamState.lastResponse;
  if (!res || res.status !== 'AVAILABLE' || !res.panjangam) {
    const cityName = res?.location
      ? lang === 'ta'
        ? res.location.nameTa
        : res.location.nameEn
      : publicPanjangamState.selectedLocationCode;
    bodyEl.innerHTML = `
      <div class="panjangam-unavailable-state">
        <span class="panjangam-status-badge is-unavailable">${escapeHtml(copy.unavailableBadge)}</span>
        <h3 class="panjangam-card-title">${escapeHtml(copy.unavailableTitle)}</h3>
        <p class="panjangam-card-note">
          ${escapeHtml(copy.unavailableNote)}
          (${escapeHtml(cityName || '')} · ${escapeHtml(publicPanjangamState.selectedDate)})
        </p>
        <div style="margin-top:0.85rem;">
          <button type="button" class="panjangam-chip-btn" id="panjangam-back-today-btn">${escapeHtml(copy.backToToday)}</button>
        </div>
      </div>
    `;
    document.getElementById('panjangam-back-today-btn')?.addEventListener('click', () => {
      const today = getTodayIstDateString();
      publicPanjangamState.selectedDate = today;
      const dateInput = document.getElementById('panjangam-date-input');
      if (dateInput) dateInput.value = today;
      loadPublicPanjangamData();
    });
    return;
  }

  const p = res.panjangam;
  const cityName = lang === 'ta' ? res.location.nameTa : res.location.nameEn;
  const badgeText = res.isOverridden ? copy.overriddenBadge : copy.liveBadge;
  const noteText = res.editorialNote ? res.editorialNote[lang] || res.editorialNote.en : null;

  const endMeta = (limb) => {
    const nextDay = limb.endsOnNextLocalDate ? ` ${copy.nextDay}` : '';
    return `${copy.until} ${limb.endsAtLocalHHMM} IST${nextDay}`;
  };

  const pakshaText = p.tithi.paksha ? ` · ${p.tithi.paksha[lang] || p.tithi.paksha.en}` : '';

  bodyEl.innerHTML = `
    <div class="panjangam-live-header">
      <div>
        <span class="panjangam-status-badge is-live">${escapeHtml(badgeText)}</span>
        <h3 class="panjangam-card-title">${escapeHtml(cityName)} — ${escapeHtml(res.date)} (${escapeHtml(p.vara.label[lang])})</h3>
      </div>
      <div class="panjangam-solar-strip">
        <span class="panjangam-solar-pill">🌅 ${escapeHtml(copy.sunrise)}: <strong>${escapeHtml(p.sunrise.localHHMM)}</strong> IST</span>
        <span class="panjangam-solar-pill">🌇 ${escapeHtml(copy.sunset)}: <strong>${escapeHtml(p.sunset.localHHMM)}</strong> IST</span>
      </div>
    </div>

    ${
      noteText
        ? `<div class="panjangam-editorial-note" role="note"><strong>Note:</strong> ${escapeHtml(noteText)}</div>`
        : ''
    }

    <div class="panjangam-slots-grid" aria-label="Verified Daily Panjangam Values">
      <div class="panjangam-slot-item">
        <span class="panjangam-slot-label">${escapeHtml(copy.vara)}</span>
        <strong class="panjangam-slot-value">${escapeHtml(p.vara.label[lang])}</strong>
        <span class="panjangam-slot-meta">${escapeHtml(p.vara.sanskrit)}</span>
      </div>

      <div class="panjangam-slot-item">
        <span class="panjangam-slot-label">${escapeHtml(copy.sunrise)} &amp; ${escapeHtml(copy.sunset)}</span>
        <strong class="panjangam-slot-value">${escapeHtml(p.sunrise.localHHMM)} / ${escapeHtml(p.sunset.localHHMM)}</strong>
        <span class="panjangam-slot-meta">${escapeHtml(cityName)} · IST (Asia/Kolkata)</span>
      </div>

      <div class="panjangam-slot-item">
        <span class="panjangam-slot-label">${escapeHtml(copy.tithi)}</span>
        <strong class="panjangam-slot-value">${escapeHtml(p.tithi.label[lang])}</strong>
        <span class="panjangam-slot-meta">${escapeHtml(endMeta(p.tithi))}${escapeHtml(pakshaText)}</span>
        ${renderLimbTransitionsHtml(p.tithi, lang, copy)}
      </div>

      <div class="panjangam-slot-item">
        <span class="panjangam-slot-label">${escapeHtml(copy.nakshatra)}</span>
        <strong class="panjangam-slot-value">${escapeHtml(p.nakshatra.label[lang])}</strong>
        <span class="panjangam-slot-meta">${escapeHtml(endMeta(p.nakshatra))}</span>
        ${renderLimbTransitionsHtml(p.nakshatra, lang, copy)}
      </div>

      <div class="panjangam-slot-item">
        <span class="panjangam-slot-label">${escapeHtml(copy.yoga)}</span>
        <strong class="panjangam-slot-value">${escapeHtml(p.yoga.label[lang])}</strong>
        <span class="panjangam-slot-meta">${escapeHtml(endMeta(p.yoga))}</span>
        ${renderLimbTransitionsHtml(p.yoga, lang, copy)}
      </div>

      <div class="panjangam-slot-item">
        <span class="panjangam-slot-label">${escapeHtml(copy.karana)}</span>
        <strong class="panjangam-slot-value">${escapeHtml(p.karana.label[lang])}</strong>
        <span class="panjangam-slot-meta">${escapeHtml(endMeta(p.karana))}</span>
        ${renderLimbTransitionsHtml(p.karana, lang, copy)}
      </div>
    </div>

    <div class="panjangam-timings-strip" aria-label="Rahu Kalam, Yamagandam, and Gulikai">
      <div class="panjangam-timing-card is-rahu">
        <span class="panjangam-slot-label">${escapeHtml(copy.rahuKalam)}</span>
        <strong class="panjangam-slot-value">${escapeHtml(p.timings.rahuKalam.startLocalHHMM)} – ${escapeHtml(p.timings.rahuKalam.endLocalHHMM)} IST</strong>
        <span class="panjangam-slot-meta">${escapeHtml(copy.kalaHint)}</span>
      </div>
      <div class="panjangam-timing-card">
        <span class="panjangam-slot-label">${escapeHtml(copy.yamagandam)}</span>
        <strong class="panjangam-slot-value">${escapeHtml(p.timings.yamagandam.startLocalHHMM)} – ${escapeHtml(p.timings.yamagandam.endLocalHHMM)} IST</strong>
        <span class="panjangam-slot-meta">${escapeHtml(copy.kalaHint)}</span>
      </div>
      <div class="panjangam-timing-card">
        <span class="panjangam-slot-label">${escapeHtml(copy.gulikai)}</span>
        <strong class="panjangam-slot-value">${escapeHtml(p.timings.gulikai.startLocalHHMM)} – ${escapeHtml(p.timings.gulikai.endLocalHHMM)} IST</strong>
        <span class="panjangam-slot-meta">${escapeHtml(copy.kalaHint)}</span>
      </div>
    </div>
  `;

  if (provEl && p.provenance) {
    provEl.innerHTML = `Engine: Thirukanitha (${escapeHtml(p.ayanamsa.name)} ${escapeHtml(String(p.ayanamsa.degreesAtSunrise))}°) · <code>${escapeHtml(p.provenance.ephemerisVersion)}</code> · ${escapeHtml(copy.deferredFootnote)}`;
  }
}

async function loadPublicPanjangamData() {
  if (!publicPanjangamState.selectedLocationCode) {
    renderPanjangamBody();
    return;
  }

  publicPanjangamState.loading = true;
  publicPanjangamState.lastError = null;
  renderPanjangamBody();

  try {
    const base = getPublicApiBaseUrl();
    const qs = new URLSearchParams({
      location: publicPanjangamState.selectedLocationCode,
      date: publicPanjangamState.selectedDate || getTodayIstDateString()
    });
    const res = await fetch(`${base}/public/panjangam?${qs.toString()}`, {
      headers: { Accept: 'application/json' }
    });
    const json = await res.json().catch(() => null);
    if (!res.ok || !json || !json.data) {
      throw new Error(json?.error?.message || `HTTP ${res.status}`);
    }
    publicPanjangamState.lastResponse = json.data;
  } catch (err) {
    publicPanjangamState.lastError = err instanceof Error ? err.message : 'Unable to load Daily Panjangam';
    publicPanjangamState.lastResponse = null;
  } finally {
    publicPanjangamState.loading = false;
    renderPanjangamBody();
  }
}

async function initPublicDailyPanjangam() {
  if (!document.getElementById('panjangam-widget')) return;

  publicPanjangamState.selectedDate = getTodayIstDateString();
  const dateInput = document.getElementById('panjangam-date-input');
  if (dateInput) {
    dateInput.value = publicPanjangamState.selectedDate;
    dateInput.addEventListener('change', (e) => {
      const val = e.target.value;
      if (!val) return;
      publicPanjangamState.selectedDate = val;
      if (publicPanjangamState.selectedLocationCode) {
        loadPublicPanjangamData();
      }
    });
  }

  document.getElementById('panjangam-today-btn')?.addEventListener('click', () => {
    const today = getTodayIstDateString();
    publicPanjangamState.selectedDate = today;
    if (dateInput) dateInput.value = today;
    if (publicPanjangamState.selectedLocationCode) {
      loadPublicPanjangamData();
    }
  });

  try {
    const savedLang = localStorage.getItem(PANJANGAM_STORAGE_LANG_KEY);
    if (savedLang === 'ta' || savedLang === 'en') {
      publicPanjangamState.lang = savedLang;
    }
  } catch {}

  document.querySelectorAll('.panjangam-lang-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const nextLang = btn.dataset.panjangamLang === 'ta' ? 'ta' : 'en';
      publicPanjangamState.lang = nextLang;
      try {
        localStorage.setItem(PANJANGAM_STORAGE_LANG_KEY, nextLang);
      } catch {}
      renderPanjangamControls();
      renderPanjangamBody();
    });
  });

  try {
    const base = getPublicApiBaseUrl();
    const res = await fetch(`${base}/public/panjangam/locations`, {
      headers: { Accept: 'application/json' }
    });
    const json = await res.json().catch(() => null);
    if (res.ok && Array.isArray(json?.data)) {
      publicPanjangamState.locations = json.data;
    }
  } catch {
    publicPanjangamState.locations = [];
  }

  // Restore ONLY an explicit previous visitor choice; never silently default to Chennai
  try {
    const savedLoc = localStorage.getItem(PANJANGAM_STORAGE_LOCATION_KEY);
    if (
      savedLoc &&
      publicPanjangamState.locations.some((loc) => loc.code === savedLoc)
    ) {
      publicPanjangamState.selectedLocationCode = savedLoc;
    }
  } catch {}

  renderPanjangamControls();
  if (publicPanjangamState.selectedLocationCode) {
    loadPublicPanjangamData();
  } else {
    renderPanjangamBody();
  }
}

// ============================================================================
// DYNAMIC WEBSITE MANAGEMENT HYDRATION (Hero, Why Choose Us & Running Quotes)
// Consumes GET /api/v1/public/website-content while keeping static HTML intact
// as a resilient fallback if the API is unreachable or unpublished.
// ============================================================================

const WHY_CHOOSE_CARD_ICONS = [
  '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 2 7 12 12 22 7 12 2"></polygon><polyline points="2 17 12 22 22 17"></polyline><polyline points="2 12 12 17 22 12"></polyline></svg>',
  '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path><polyline points="9 12 11 14 15 10"></polyline></svg>',
  '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"></path><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"></path></svg>',
  '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"></path></svg>',
  '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76"></polygon></svg>',
  '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><line x1="2" y1="12" x2="22" y2="12"></line><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"></path></svg>'
];

const QUOTE_MARQUEE_GLYPHS = ['ॐ', '🪔', '✨', '🌿'];

function isSafePublicAssetUrl(url) {
  if (typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (!trimmed || trimmed.length > 500) return false;
  if (/[\u0000-\u001F\u007F\\]/.test(trimmed)) return false;
  if (trimmed.startsWith('/')) {
    if (trimmed.startsWith('//') || trimmed.includes('..') || trimmed.includes('/.')) return false;
    return /^\/assets\/[a-zA-Z0-9._/-]+$/.test(trimmed);
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    return host !== 'localhost' && host !== '127.0.0.1' && host !== '::1';
  } catch {
    return false;
  }
}

function applyPublicWebsiteContent(content) {
  if (!content || typeof content !== 'object') return;
  const visibility = content.visibility && typeof content.visibility === 'object' ? content.visibility : {};

  // A. Hero Section
  const heroSection = document.getElementById('home');
  if (heroSection) {
    const showHero = visibility.showHeroSection !== false;
    heroSection.hidden = !showHero;
    if (showHero) {
      const taglineEl = document.getElementById('hero-tagline-text');
      if (taglineEl && typeof content.tagline === 'string' && content.tagline.trim()) {
        taglineEl.textContent = content.tagline.trim();
      }
      const headingEl = document.getElementById('hero-main-heading');
      if (headingEl && typeof content.heroTitle === 'string' && content.heroTitle.trim()) {
        headingEl.textContent = content.heroTitle.trim();
      }
      const subtitleEl = document.getElementById('hero-subtitle');
      if (subtitleEl && typeof content.heroSubtitle === 'string') {
        const cleanSub = content.heroSubtitle.trim();
        subtitleEl.textContent = cleanSub;
        subtitleEl.hidden = cleanSub.length === 0;
      }
      const descEl = document.getElementById('hero-description');
      if (descEl && typeof content.heroDescription === 'string' && content.heroDescription.trim()) {
        descEl.textContent = content.heroDescription.trim();
      }
      const imgEl = document.getElementById('hero-image');
      if (imgEl && typeof content.heroImageUrl === 'string' && isSafePublicAssetUrl(content.heroImageUrl)) {
        imgEl.setAttribute('src', content.heroImageUrl.trim());
      }
    }
  }

  // B. Why Choose Us Section
  const whySection = document.getElementById('why-choose-us');
  if (whySection && content.whyChoose && typeof content.whyChoose === 'object') {
    const showWhy = visibility.showWhyChooseSection !== false;
    whySection.hidden = !showWhy;
    if (showWhy) {
      const whyHeadEl = document.getElementById('why-choose-heading');
      if (whyHeadEl && typeof content.whyChoose.heading === 'string' && content.whyChoose.heading.trim()) {
        whyHeadEl.textContent = content.whyChoose.heading.trim();
      }
      const whyDescEl = document.getElementById('why-choose-description');
      if (whyDescEl && typeof content.whyChoose.description === 'string') {
        const cleanDesc = content.whyChoose.description.trim();
        whyDescEl.textContent = cleanDesc;
        whyDescEl.hidden = cleanDesc.length === 0;
      }
      const cardsGrid = document.getElementById('why-choose-cards-grid');
      if (cardsGrid && Array.isArray(content.whyChoose.cards)) {
        const orderedCards = [...content.whyChoose.cards]
          .filter((c) => c && typeof c.title === 'string' && typeof c.description === 'string')
          .sort((a, b) => (Number(a.displayOrder) || 0) - (Number(b.displayOrder) || 0));

        cardsGrid.innerHTML = orderedCards
          .map((card, idx) => {
            const iconSvg = WHY_CHOOSE_CARD_ICONS[idx % WHY_CHOOSE_CARD_ICONS.length];
            const stagger = (idx % 6) + 1;
            return `
              <div class="value-feature-card scroll-reveal is-revealed stagger-${stagger}">
                <div class="feature-icon-badge">${iconSvg}</div>
                <h3 class="feature-card-title">${escapeHtml(card.title)}</h3>
                <p class="feature-card-desc">${escapeHtml(card.description)}</p>
              </div>
            `;
          })
          .join('');
      }
    }
  }

  // C. Running Quotes Strip
  const quotesSection = document.getElementById('spiritual-quotes');
  if (quotesSection && Array.isArray(content.runningQuotes)) {
    const orderedQuotes = [...content.runningQuotes]
      .filter((q) => q && typeof q.quoteText === 'string' && q.quoteText.trim())
      .sort((a, b) => (Number(a.displayOrder) || 0) - (Number(b.displayOrder) || 0));

    const showQuotes = visibility.showRunningQuotes !== false && orderedQuotes.length > 0;
    quotesSection.hidden = !showQuotes;

    const trackEl = document.getElementById('quotes-marquee-track');
    if (showQuotes && trackEl) {
      const renderQuoteItems = (isDuplicate) =>
        orderedQuotes
          .map((quote, idx) => {
            const glyph = QUOTE_MARQUEE_GLYPHS[idx % QUOTE_MARQUEE_GLYPHS.length];
            const attrText =
              typeof quote.attribution === 'string' && quote.attribution.trim()
                ? ` — ${escapeHtml(quote.attribution.trim())}`
                : '';
            return `<span class="sacred-quote-item"><span class="quote-om"${isDuplicate ? '' : ' aria-hidden="true"'}>${glyph}</span> <em>“${escapeHtml(quote.quoteText.trim())}”</em>${attrText}</span><span class="quote-sep"${isDuplicate ? '' : ' aria-hidden="true"'}>◆</span>`;
          })
          .join('');

      trackEl.innerHTML = `
        <div class="quotes-marquee-group">${renderQuoteItems(false)}</div>
        <div class="quotes-marquee-group" aria-hidden="true">${renderQuoteItems(true)}</div>
      `;
    }
  }
}

async function loadPublicWebsiteContent() {
  try {
    const res = await fetch(`${getPublicApiBaseUrl()}/public/website-content`, {
      headers: { Accept: 'application/json' },
      cache: 'no-store'
    });
    if (!res.ok) {
      // Keep static fallback HTML intact when unpublished (404) or backend unavailable
      return false;
    }
    const json = await res.json().catch(() => null);
    if (!json || !json.data) {
      return false;
    }
    applyPublicWebsiteContent(json.data);
    return true;
  } catch {
    // Graceful degradation: preserve existing static fallback content on network errors
    return false;
  }
}

function initPublicApiIntegration() {
  // Load published dynamic website content (Hero, Why Choose Us, Running Quotes)
  loadPublicWebsiteContent();

  // Load official visible services from backend
  loadPublicServices(false);

  // Initialize live Daily Panjangam module (visitor-selected Tamil Nadu location)
  initPublicDailyPanjangam();

  // Rotate client idempotency keys whenever form inputs change so genuine new edits get a fresh key
  document.getElementById('jothidam-intake-form')?.addEventListener('input', () => {
    jothidamFormState.idempotencyKey = null;
  });

  const homepageEnquiryForm = document.getElementById('homepage-enquiry-form');
  if (homepageEnquiryForm) {
    homepageEnquiryForm.addEventListener('submit', handleHomepageEnquirySubmit);
    homepageEnquiryForm.addEventListener('input', () => {
      homeEnquiryFormState.idempotencyKey = null;
    });
  }

  document.getElementById('home-enq-service')?.addEventListener('change', (e) => {
    homeEnquiryFormState.idempotencyKey = null;
    updateHomeEnquiryDynamicFields(e.target.value);
  });

  const publicServiceForm = document.getElementById('public-service-enquiry-form');
  if (publicServiceForm) {
    publicServiceForm.addEventListener('submit', handlePublicServiceEnquirySubmit);
    publicServiceForm.addEventListener('input', () => {
      publicEnquiryModalState.idempotencyKey = null;
    });
  }

  document.getElementById('pub-enq-service')?.addEventListener('change', (e) => {
    publicEnquiryModalState.idempotencyKey = null;
    updateServiceEnquiryDynamicFields(e.target.value);
  });

  const poojaForm = document.getElementById('pooja-booking-form');
  if (poojaForm) {
    poojaForm.addEventListener('submit', handlePoojaModalEnquirySubmit);
    poojaForm.addEventListener('input', () => {
      poojaFormState.idempotencyKey = null;
    });
  }

  const astroForm = document.getElementById('astro-booking-form');
  if (astroForm) {
    astroForm.addEventListener('submit', handleAstroModalEnquirySubmit);
    astroForm.addEventListener('input', () => {
      astroModalFormState.idempotencyKey = null;
    });
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initPublicApiIntegration);
} else {
  initPublicApiIntegration();
}
