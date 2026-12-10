/**
 * SANVAYA — Unified Sanatana Spiritual Ecosystem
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

// Search Suggestion Data
const searchDatabase = [
  { text: 'Ancient Karungali Malai & Bracelets', category: 'home', target: '#pooja' },
  { text: 'Thanjavur Brihadeeswarar Temple Maha Rudrabhishekam', category: 'temples', target: '#pooja' },
  { text: 'Madurai Meenakshi Swayamvara Parvathi Pooja', category: 'temples', target: '#pooja' },
  { text: 'Vedic Kundali & Birth Chart Analysis', category: 'astrology', target: '#astrology' },
  { text: 'Vaitheeswaran Koil Nadi Palm Leaf Reading', category: 'astrology', target: '#astrology' },
  { text: 'Vastu Shastra North-East (Ishanya) Audit', category: 'vastu', target: '#vastu' },
  { text: '10 Poruthams Matrimonial Horoscope Matching', category: 'matrimony', target: '#matrimony' },
  { text: 'Tamil Nadu Navagraha 9 Temples Pilgrimage Circuit', category: 'travel', target: '#pilgrimage' },
  { text: 'Arupadai Veedu Lord Murugan Yatra', category: 'travel', target: '#pilgrimage' },
  { text: '432Hz Om Dhyana Sadhana & Breath Meditation', category: 'wellness', target: '#yoga' },
  { text: 'Podcast: Science of Temple Kumbhabhishekam', category: 'podcast', target: '#media' }
];

// Multilingual Dictionary
const i18n = {
  en: {
    welcome: "Welcome to Indian Spiritual Ecosystem",
    helpline: "Helpline: 1800-SANVAYA",
    brand_sub: "Vedic · Spiritual · Ecosystem",
    search_placeholder: "Search experts, services and knowledge...",
    donation_btn: "Cow Shelter / Donation",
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
    welcome: "இந்திய ஆன்மீக சூழல் தளத்திற்கு நல்வரவு",
    helpline: "உதவி எண்: 1800-SANVAYA",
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
    welcome: "भारतीय आध्यात्मिक पारिस्थितिकी तंत्र में आपका स्वागत है",
    helpline: "हेल्पलाइन: 1800-SANVAYA",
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

    let html = `<div class="dropdown-header">Recommended Spiritual Services</div>`;
    matches.forEach(item => {
      html += `
        <div class="dropdown-item" data-category="${item.category}" data-target="${item.target}">
          <span>🪔</span>
          <span>${item.text}</span>
        </div>
      `;
    });
    dropdown.innerHTML = html;
    dropdown.classList.add('open');

    dropdown.querySelectorAll('.dropdown-item').forEach(el => {
      el.addEventListener('click', () => {
        const cat = el.getAttribute('data-category');
        const target = el.getAttribute('data-target');
        selectCategory(cat);
        dropdown.classList.remove('open');
        input.value = el.querySelector('span:nth-child(2)').textContent;
        const targetEl = document.querySelector(target);
        if (targetEl) targetEl.scrollIntoView({ behavior: 'smooth' });
        showToast(`Navigated to ${el.querySelector('span:nth-child(2)').textContent}`);
      });
    });
  }

  input.addEventListener('focus', () => renderSuggestions(input.value));
  input.addEventListener('input', (e) => renderSuggestions(e.target.value));

  document.addEventListener('click', (e) => {
    if (!e.target.closest('.header-search-container')) {
      dropdown.classList.remove('open');
    }
  });

  const form = document.getElementById('header-search-form');
  if (form) {
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const val = input.value.trim();
      if (!val) return;
      dropdown.classList.remove('open');
      showToast(`Searching for: "${val}"...`);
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
// 5. Login / Register Modal
// ==========================================================================
function openLoginModal(tab) {
  const modal = document.getElementById('login-modal');
  if (!modal) return;
  modal.classList.add('open');
  if (tab) switchLoginTab(tab);
}

function closeLoginModal() {
  const modal = document.getElementById('login-modal');
  if (modal) modal.classList.remove('open');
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
      if (e.target === modal) modal.classList.remove('open');
    });
  });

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
// VEDIC JOTHIDAM TICKET INTAKE & ADMIN WORKFLOW
// ============================================================================
let activeJothidamTicket = null;

function submitJothidamTicket(e) {
  if (e) e.preventDefault();

  const name = document.getElementById('jot-name')?.value.trim();
  const phone = document.getElementById('jot-phone')?.value.trim();
  const dob = document.getElementById('jot-dob')?.value;
  const time = document.getElementById('jot-time')?.value;
  const timeAccuracy = document.getElementById('jot-time-accuracy')?.value || 'exact';
  const place = document.getElementById('jot-place')?.value.trim();
  const langRadio = document.querySelector('input[name="jot-lang"]:checked');
  const language = langRadio ? langRadio.value : 'Tamil';
  const description = document.getElementById('jot-desc')?.value.trim() || 'General Life, Career & Dosha Guidance';

  if (!name || !phone || !dob || !time || !place) {
    if (typeof showToast === 'function') {
      showToast('Please fill all mandatory birth details marked with *', 'warning');
    }
    return;
  }

  // Generate unique Ticket ID
  const ticketId = 'SAN-JOT-' + Math.floor(10000 + Math.random() * 90000);
  const now = new Date();
  const formattedDate = now.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
  const formattedTime = now.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });

  activeJothidamTicket = {
    ticketId: ticketId,
    devoteeName: name,
    phone: phone,
    dob: dob,
    time: time + ' (' + timeAccuracy + ')',
    place: place,
    language: language,
    description: description,
    createdAt: formattedDate + ' ' + formattedTime,
    status: 'Assigned to Asthana Astrologer (Chart Computing)',
    stage: 2,
    estimatedDispatch: 'Within 24 to 48 Hours via WhatsApp'
  };

  // Persist ticket in localStorage
  try {
    const existing = JSON.parse(localStorage.getItem('sanvaya_jothidam_tickets') || '[]');
    existing.unshift(activeJothidamTicket);
    localStorage.setItem('sanvaya_jothidam_tickets', JSON.stringify(existing));
    localStorage.setItem('sanvaya_current_jothidam_ticket', JSON.stringify(activeJothidamTicket));
  } catch (err) {}

  // Update Modal content
  const modalTicketIdEl = document.getElementById('modal-ticket-id');
  if (modalTicketIdEl) modalTicketIdEl.textContent = ticketId;

  const detailsContainer = document.getElementById('modal-ticket-details');
  if (detailsContainer) {
    detailsContainer.innerHTML = `
      <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 0.6rem 1rem; font-size: 0.85rem;">
        <div><strong style="color:var(--text-secondary);">Devotee Name:</strong> ${activeJothidamTicket.devoteeName}</div>
        <div><strong style="color:var(--text-secondary);">WhatsApp:</strong> +91 ${activeJothidamTicket.phone}</div>
        <div><strong style="color:var(--text-secondary);">Date of Birth:</strong> ${activeJothidamTicket.dob}</div>
        <div><strong style="color:var(--text-secondary);">Time of Birth:</strong> ${activeJothidamTicket.time}</div>
        <div style="grid-column: 1 / -1;"><strong style="color:var(--text-secondary);">Place of Birth:</strong> ${activeJothidamTicket.place}</div>
        <div><strong style="color:var(--text-secondary);">Report Language:</strong> ${activeJothidamTicket.language}</div>
        <div><strong style="color:var(--text-secondary);">Estimated Delivery:</strong> 24-48 Hours</div>
        <div style="grid-column: 1 / -1; border-top: 1px dashed var(--border-subtle); padding-top: 0.5rem; margin-top: 0.2rem;">
          <strong style="color:var(--text-secondary);">Specific Query:</strong> ${activeJothidamTicket.description}
        </div>
      </div>
    `;
  }

  // Open confirmation modal
  const modal = document.getElementById('jothidam-ticket-modal');
  if (modal) modal.classList.add('open');

  // Play sacred temple chime and show toast
  if (typeof playTempleBell === 'function') playTempleBell();
  if (typeof showToast === 'function') {
    showToast('Ticket ' + ticketId + ' raised! Sent to Astrologer & Admin review queue. 🪔', 'success');
  }

  // Reset form
  const form = document.getElementById('jothidam-intake-form');
  if (form) form.reset();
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
SANVAYA - SACRED VEDIC JOTHIDAM TICKET CONFIRMATION
==================================================
Ticket ID         : ${activeJothidamTicket.ticketId}
Date Logged       : ${activeJothidamTicket.createdAt}
Devotee Name      : ${activeJothidamTicket.devoteeName}
Contact WhatsApp  : +91 ${activeJothidamTicket.phone}
Date of Birth     : ${activeJothidamTicket.dob}
Time of Birth     : ${activeJothidamTicket.time}
Place of Birth    : ${activeJothidamTicket.place}
Report Language   : ${activeJothidamTicket.language}
Life Area / Query : ${activeJothidamTicket.description}
--------------------------------------------------
LIFECYCLE STATUS
[✓] Step 1: Ticket Raised & Coordinates Logged
[•] Step 2: Asthana Astrologer Chart Calculation (In Progress)
[ ] Step 3: Backend Admin Audit & Remedy Verification
[ ] Step 4: Final Jothidam WhatsApp Dispatch (Within 24-48 Hrs)
--------------------------------------------------
Our Vedic Asthana Vidwans are computing your 12-Bhava chart, 
Navamsa, and current Dasa-Bhukti. Upon backend administrative 
verification, your detailed report with sacred remedies and 
temple pariharams will be dispatched to your WhatsApp.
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
    if (typeof showToast === 'function') showToast('Please enter a ticket number e.g. SAN-JOT-78420', 'warning');
    return;
  }

  box.style.display = 'block';

  // Check in localStorage
  let match = null;
  try {
    const saved = JSON.parse(localStorage.getItem('sanvaya_jothidam_tickets') || '[]');
    match = saved.find(t => t.ticketId.toUpperCase() === query);
  } catch (e) {}

  if (match) {
    box.innerHTML = `
      <div style="color: #FDE68A; font-weight: 700; margin-bottom: 0.3rem;">✓ Ticket Found: ${match.ticketId}</div>
      <div><strong>Devotee:</strong> ${match.devoteeName} (DOB: ${match.dob})</div>
      <div style="color: #86EFAC; margin-top: 0.3rem;"><strong>Status:</strong> ${match.status}</div>
      <div style="font-size: 0.74rem; color: #D8EEDC; margin-top: 0.3rem;">📍 Destination: +91 ${match.phone} via WhatsApp • Est. 24-48 hrs</div>
    `;
  } else {
    // Simulated live ticket lookup
    box.innerHTML = `
      <div style="color: #FDE68A; font-weight: 700; margin-bottom: 0.3rem;">✓ Active Ticket: ${query}</div>
      <div><strong>Status:</strong> Chart Calculated • In Backend Admin Review Queue</div>
      <div style="color: #86EFAC; margin-top: 0.25rem;"><strong>Next Action:</strong> Consecrated report will dispatch to registered WhatsApp within 24 hours.</div>
    `;
  }
  if (typeof playTempleBell === 'function') playTempleBell();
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
  'donation-seva': {
    badge: '🙏 14 • DONATION & SEVA',
    title: 'Donation and Seva',
    desc: 'Offer transparent Annadanam (sacred food service), Go-Samrakshana (cow protection), Veda Pathashala scholarships, and historic village temple renovation seva.',
    highlights: [
      '✓ 100% transparent Annadanam & Go-Shala seva receipts',
      '✓ Support rural Veda Pathashalas and temple lamp (Nitya Deepam)',
      '✓ Sanctified acknowledgement & blessings from beneficiary shrines'
    ],
    ctaLabel: 'Offer Sacred Seva',
    ctaAction: () => { closeModal('category-detail-modal'); openModal('pooja-modal'); }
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
  'business-network': {
    badge: '🤝 18 • BUSINESS & PARTNER NETWORK',
    title: 'Business and Partner Network',
    desc: 'Collaborate with Divine Bharat! Onboard as a verified Vedic Astrologer, Temple Archakar, Ayurvedic Vaidya, Yoga Guru, Pilgrimage Organizer, or Devotional Artisan.',
    highlights: [
      '✓ Zero-friction onboarding for verified priests, scholars & healers',
      '✓ Direct pan-India devotee discovery, ticketing & payout tools',
      '✓ Dedicated partner dashboard for temples, ashrams & artisans'
    ],
    ctaLabel: 'Join Partner Network',
    ctaAction: () => { closeModal('category-detail-modal'); openLoginModal('partner'); }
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

  if (badgeEl) badgeEl.textContent = info.badge;
  if (titleEl) titleEl.textContent = info.title;
  if (descEl) descEl.textContent = info.desc;
  if (listEl) {
    listEl.innerHTML = info.highlights.map(item => `<li>${item}</li>`).join('');
  }
  if (primaryBtn) {
    primaryBtn.innerHTML = `<span>🪔</span> ${info.ctaLabel}`;
    primaryBtn.onclick = info.ctaAction;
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
