// go PAGEZ Shared Application Script

// Theme Manager: Dark & Light mode toggle
function initTheme() {
    const savedTheme = localStorage.getItem('goPagezTheme') || localStorage.getItem('cpTheme') || 'light';
    applyTheme(savedTheme);

    const toggleBtns = document.querySelectorAll('#darkModeToggle, .theme-toggle-btn, [data-toggle="theme"]');
    toggleBtns.forEach(btn => {
        btn.onclick = (e) => {
            e.preventDefault();
            const currentTheme = document.documentElement.getAttribute('data-bs-theme') || 'light';
            const newTheme = currentTheme === 'dark' ? 'light' : 'dark';
            applyTheme(newTheme);
        };
    });
}

function applyTheme(theme) {
    document.documentElement.setAttribute('data-bs-theme', theme);
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('goPagezTheme', theme);
    localStorage.setItem('cpTheme', theme);

    // Update icons
    const icons = document.querySelectorAll('#themeIcon, .theme-toggle-icon');
    icons.forEach(icon => {
        if (theme === 'dark') {
            icon.className = 'fa-solid fa-sun';
            if (icon.parentElement) icon.parentElement.setAttribute('title', 'Switch to Light Mode');
        } else {
            icon.className = 'fa-solid fa-moon';
            if (icon.parentElement) icon.parentElement.setAttribute('title', 'Switch to Dark Mode');
        }
    });
}

// Auto-run theme immediately
initTheme();
applySiteCustomizations();

document.addEventListener('DOMContentLoaded', () => {
    initTheme();
    initDB();
    renderDynamicCategories();
    renderDynamicLocations();
    applySiteCustomizations();
    initNavbarAuth();
    initSubcategories();
    initPostAdForm();
    loadPublishedAds();
    loadAdDetails();
    initLiveChatAI();
    startLiveSyncEngine();
});

let _lastServerDbSignature = '';
let _liveSyncChannel = null;
try {
    if (typeof BroadcastChannel !== 'undefined') {
        _liveSyncChannel = new BroadcastChannel('goPagezLiveSync');
    }
} catch (e) {}

function notifyLiveSync() {
    try {
        if (_liveSyncChannel) _liveSyncChannel.postMessage({ ts: Date.now() });
    } catch (e) {}
}
window.notifyLiveSync = notifyLiveSync;

function applySyncedSnapshot(data) {
    if (!data) return;
    const existingDb = JSON.parse(localStorage.getItem('classifiedDB') || '{}');
    const mergedDb = {
        ...existingDb,
        ads: Array.isArray(data.ads) ? data.ads : (existingDb.ads || []),
        users: Array.isArray(data.users) ? data.users : (existingDb.users || []),
        categories: Array.isArray(data.categories) ? data.categories : (existingDb.categories || []),
        locations: Array.isArray(data.locations) ? data.locations : (existingDb.locations || []),
        nextAdNumber: data.nextAdNumber || existingDb.nextAdNumber || 1005,
        bookings: Array.isArray(data.bookings) ? data.bookings : (existingDb.bookings || []),
        reports: Array.isArray(data.reports) ? data.reports : (existingDb.reports || [])
    };
    localStorage.setItem('classifiedDB', JSON.stringify(mergedDb));

    const activeAds = mergedDb.ads.filter(ad => !ad.status || ad.status === 'Approved').map(ad => ({
        ...ad,
        categoryKey: ad.categoryKey || normalizeCategoryKey(ad.category),
        package: ad.featured ? 'featured' : (ad.package || 'free'),
        postedTime: ad.postedTime || 'Recently'
    }));
    localStorage.setItem('publishedAds', JSON.stringify(activeAds));

    if (data.siteCustomConfig) {
        localStorage.setItem('siteCustomConfig', JSON.stringify(data.siteCustomConfig));
    }

    // Keep logged-in user profile/avatar/role synced live if Admin updated it
    try {
        const curUser = JSON.parse(localStorage.getItem('currentUser') || 'null');
        if (curUser && curUser.username && Array.isArray(mergedDb.users)) {
            const freshUser = mergedDb.users.find(u =>
                (curUser.id && String(u.id) === String(curUser.id)) ||
                (u.username && u.username.toLowerCase() === curUser.username.toLowerCase())
            );
            if (freshUser) {
                localStorage.setItem('currentUser', JSON.stringify(freshUser));
                document.querySelectorAll('.user-nav-dropdown, .user-nav-item, .auth-nav-link, .auth-nav-item').forEach(el => el.remove());
                initNavbarAuth();
            }
        }
    } catch (e) {}

    renderDynamicCategories();
    renderDynamicLocations();
    applySiteCustomizations();
    loadPublishedAds();
    refreshLiveAdDetailsView(mergedDb.ads);
    window.dispatchEvent(new CustomEvent('goPagezDbSynced', { detail: mergedDb }));
}

function refreshLiveAdDetailsView(ads) {
    if (!document.getElementById('adDescriptionDisplay')) return;
    const params = new URLSearchParams(window.location.search);
    const adId = params.get('id');
    const ad = adId ? (ads || []).find(a => String(a.id) === String(adId)) : (ads || [])[0];
    if (!ad) return;
    document.querySelectorAll('.ad-title-display').forEach(el => el.textContent = ad.title || '');
    const cleanPrice = String(ad.price || 'Rs. 0').replace(/\(Negotiable\)/gi, '').trim();
    const isNeg = ad.negotiable || String(ad.price || '').toLowerCase().includes('negotiable');
    document.querySelectorAll('.ad-price-display').forEach(el => {
        el.innerHTML = `${cleanPrice} ${isNeg ? '<span class="badge bg-light text-muted border fw-normal fs-6 ms-2 align-middle">Negotiable</span>' : ''}`;
    });
    const descEl = document.getElementById('adDescriptionDisplay');
    if (descEl) descEl.innerHTML = ad.description ? ad.description.replace(/\n/g, '<br>') : '';
    const v = Number(ad.views || 0);
    document.querySelectorAll('#adViewsDisplay, .ad-views-display').forEach(el => {
        el.innerHTML = `<i class="fa-regular fa-eye me-1 text-primary"></i> ${v} ${v === 1 ? 'View' : 'Views'}`;
    });
}

// Sync live database from separate server database (data/database.json)
async function syncFromServerDB(forceRender = false) {
    if (window.location.protocol === 'file:') return;
    try {
        const res = await fetch('/api/db', { cache: 'no-store' });
        if (!res.ok) return;
        const rawText = await res.text();
        if (!forceRender && rawText === _lastServerDbSignature) return;
        const data = JSON.parse(rawText);
        if (!data || !data.ok) return;
        _lastServerDbSignature = rawText;
        applySyncedSnapshot(data);
    } catch (e) {
        // Offline / static fallback silently uses localStorage
    }
}

function startLiveSyncEngine() {
    syncFromServerDB(true);

    // Cross-tab instant sync
    if (_liveSyncChannel) {
        _liveSyncChannel.onmessage = () => syncFromServerDB(true);
    }
    window.addEventListener('storage', (ev) => {
        if (ev.key === 'classifiedDB' || ev.key === 'siteCustomConfig' || ev.key === 'publishedAds') {
            renderDynamicCategories();
            renderDynamicLocations();
            applySiteCustomizations();
            loadPublishedAds();
            window.dispatchEvent(new CustomEvent('goPagezDbSynced'));
        }
    });

    // Live polling every 3s when tab is visible
    if (window.location.protocol !== 'file:') {
        setInterval(() => {
            if (!document.hidden) syncFromServerDB(false);
        }, 3000);
    }
}

// Load Live Chat AI Assistant
function initLiveChatAI() {
    if (document.getElementById('liveChatScript') || document.getElementById('goPagezChatWidget')) return;
    const script = document.createElement('script');
    script.id = 'liveChatScript';
    script.src = 'js/livechat-ai.js';
    document.head.appendChild(script);
}

// Subcategories mapping dictionary
const subcategoriesData = {
    cars: ['Cars', 'Motorbikes & Scooters', 'Vans & Three-Wheelers', 'Busses & Heavy Vehicles', 'Auto Parts & Accessories', 'Boats & Watercraft'],
    property: ['Land For Sale', 'Houses For Sale', 'Apartments For Sale', 'Houses For Rent', 'Commercial Property', 'Short Term & Holiday Lets'],
    electronics: ['Laptops & Computers', 'TVs, Audio & Video', 'Cameras & Camcorders', 'Home & Kitchen Appliances', 'Video Games & Consoles', 'Computer Accessories'],
    jobs: ['IT & Software Development', 'Sales & Telemarketing', 'Driver & Transport', 'Accounting & Finance', 'Hotel & Tourism', 'Cleaning & Domestic Work'],
    mobile: ['Mobile Phones', 'Tablets', 'Smartwatches & Fitness Trackers', 'Mobile Accessories', 'VIP Phone Numbers & SIMs'],
    fashion: ['Clothing & Apparel', 'Shoes & Footwear', 'Watches & Accessories', 'Jewelry & Cosmetics', 'Bags & Luggage'],
    pets: ['Dogs & Puppies', 'Cats & Kittens', 'Birds', 'Fish & Aquariums', 'Pet Food & Accessories'],
    services: ['Home Services', 'Domestic Help', 'Vehicle Services', 'Education & Classes', 'Event Services', 'Financial Services'],
    home: ['Furniture', 'Kitchen & Dining', 'Home Decor', 'Garden & Outdoor', 'Lighting']
};
function initSubcategories() {
    const categorySelect = document.getElementById('category');
    const subcategorySelect = document.getElementById('subcategory');
    const titleInput = document.getElementById('adTitle');
    
    // Condition කොටස සොයාගැනීම (radio buttons අඩංගු මවුපිය div එක)
    const conditionContainer = document.querySelector('input[name="itemCondition"]')?.closest('.mb-3, .form-group') || document.getElementById('conditionWrapper');

    if (!categorySelect || !subcategorySelect) return;

    // Condition field එක hide කළ යුතු Categories
    const hideConditionCategories = ['pets', 'jobs', 'services', 'property'];

    // Category අනුව Title එකට දිය යුතු template එක
    const titleTemplates = {
        'pets': 'Adopt/Buy Pet - ',
        'cars': 'Used Car - ',
        'property': 'Property for Sale - ',
        'mobile': 'Mobile Phone - ',
        'electronics': 'Electronics - ',
        'jobs': 'Job Vacancy - ',
        'services': 'Service - ',
        'fashion': 'Fashion Apparel - ',
        'home': 'Home Item - '
    };

    function updateFormLogic() {
        const catVal = categorySelect.value;
        
        // 1. Condition පෙන්වීම හෝ සැඟවීම
        if (conditionContainer) {
            const shouldHide = hideConditionCategories.includes(catVal);
            conditionContainer.style.display = shouldHide ? 'none' : '';
        }

        // 2. Title එක update කිරීම
        if (titleInput && titleTemplates[catVal]) {
            // දැනට title එක හිස් නම් හෝ කලින් auto-fill කරපු එකක් නම් විතරක් replace කරන්න
            if (!titleInput.value.trim() || titleInput.dataset.isAutoTemplated === 'true') {
                titleInput.value = titleTemplates[catVal];
                titleInput.dataset.isAutoTemplated = 'true';
            }
        }
    }

    // User අතින් title එක edit කළොත් auto-template වීම නතර කරන්න
    if (titleInput) {
        titleInput.addEventListener('input', function() {
            this.dataset.isAutoTemplated = 'false';
        });
    }

    categorySelect.addEventListener('change', function() {
        const catVal = this.value;
        const subList = subcategoriesData[catVal] || [];

        subcategorySelect.innerHTML = '<option value="" selected disabled>Select Subcategory</option>';
        subList.forEach(sub => {
            const opt = document.createElement('option');
            opt.value = sub.toLowerCase().replace(/[^a-z0-9]/g, '-');
            opt.textContent = sub;
            subcategorySelect.appendChild(opt);
        });
        subcategorySelect.disabled = false;

        updateFormLogic();
    });
}

// ================================================
// INDEXED-DB UNLIMITED MEDIA STORAGE ENGINE
// ================================================
const IDB_NAME = 'goPagezMediaDB';
const IDB_STORE = 'mediaStore';

function openMediaDB() {
    return new Promise((resolve, reject) => {
        const req = indexedDB.open(IDB_NAME, 1);
        req.onupgradeneeded = e => {
            const db = e.target.result;
            if (!db.objectStoreNames.contains(IDB_STORE)) {
                db.createObjectStore(IDB_STORE);
            }
        };
        req.onsuccess = e => resolve(e.target.result);
        req.onerror = e => reject(e.target.error);
    });
}

async function getMediaItem(key) {
    try {
        const db = await openMediaDB();
        return new Promise((resolve) => {
            const tx = db.transaction(IDB_STORE, 'readonly');
            const req = tx.objectStore(IDB_STORE).get(key);
            req.onsuccess = () => resolve(req.result);
            req.onerror = () => resolve(null);
        });
    } catch(e) {
        return null;
    }
}

// Ultra-efficient image compression helper (~30KB per photo)
function compressImage(file, maxDim = 720, quality = 0.62, callback) {
    const reader = new FileReader();
    reader.onload = e => {
        const img = new Image();
        img.onload = () => {
            let w = img.width, h = img.height;
            if (w > maxDim || h > maxDim) {
                if (w > h) { h = Math.round(h * maxDim / w); w = maxDim; }
                else       { w = Math.round(w * maxDim / h); h = maxDim; }
            }
            const c = document.createElement('canvas');
            c.width = w; c.height = h;
            c.getContext('2d').drawImage(img, 0, 0, w, h);
            callback(c.toDataURL('image/jpeg', quality));
        };
        img.src = e.target.result;
    };
    reader.readAsDataURL(file);
}

// Function to handle posting a new ad from post-ad.html
function initPostAdForm() {
    const postForm = document.getElementById('postAdForm');
    const imageInput = document.getElementById('imageUpload');
    const previewContainer = document.getElementById('imagePreview');
    const dropzone = document.getElementById('imageDropzone');
    let uploadedImages = [];

    // Pre-fill logged-in user credentials
    try {
        const currentUser = JSON.parse(localStorage.getItem('currentUser') || 'null');
        if (currentUser) {
            const sName = document.getElementById('sellerName');
            const sPhone = document.getElementById('sellerPhone');
            const sEmail = document.getElementById('sellerEmail');
            if (sName && !sName.value) sName.value = currentUser.name || '';
            if (sPhone && !sPhone.value) sPhone.value = currentUser.phone || '';
            if (sEmail && !sEmail.value) sEmail.value = currentUser.email || '';
        }
    } catch (e) {}

    // Link Same As Phone checkbox
    const sameAsPhone = document.getElementById('sameAsPhone');
    const phoneInput = document.getElementById('sellerPhone');
    const waInput = document.getElementById('sellerWhatsapp');
    if (sameAsPhone && phoneInput && waInput) {
        sameAsPhone.addEventListener('change', function() {
            if (this.checked) {
                waInput.value = phoneInput.value;
                waInput.readOnly = true;
            } else {
                waInput.readOnly = false;
            }
        });
        phoneInput.addEventListener('input', function() {
            if (sameAsPhone.checked) {
                waInput.value = this.value;
            }
        });
    }

    function renderImagePreviews() {
        if (!previewContainer) return;
        previewContainer.innerHTML = '';
        uploadedImages.forEach((imgUrl, index) => {
            const col = document.createElement('div');
            col.className = 'col position-relative';
            col.innerHTML = `
                <div class="card h-100 border-0 shadow-sm overflow-hidden rounded position-relative">
                    <img src="${imgUrl}" class="card-img-top" style="height: 90px; object-fit: cover;">
                    ${index === 0 ? '<span class="badge bg-primary position-absolute top-0 start-0 m-1" style="font-size:10px;">Primary</span>' : ''}
                    <button type="button" class="btn btn-danger btn-sm position-absolute top-0 end-0 m-1 p-0 rounded-circle d-flex align-items-center justify-content-center remove-img-btn" style="width:22px; height:22px; font-size:12px; line-height:1;" title="Remove Photo">&times;</button>
                </div>
            `;
            col.querySelector('.remove-img-btn').addEventListener('click', (ev) => {
                ev.preventDefault();
                uploadedImages.splice(index, 1);
                renderImagePreviews();
            });
            previewContainer.appendChild(col);
        });
    }

    function processSelectedFiles(files) {
        const fileList = Array.from(files).slice(0, 10 - uploadedImages.length);
        if (fileList.length === 0) return;
        fileList.forEach(file => {
            compressImage(file, 800, 0.72, function(compressedDataUrl) {
                uploadedImages.push(compressedDataUrl);
                renderImagePreviews();
            });
        });
    }

    if (imageInput && previewContainer) {
        imageInput.addEventListener('change', function(e) {
            processSelectedFiles(e.target.files);
        });
    }

    // Drag and drop onto image dropzone
    if (dropzone) {
        ['dragenter', 'dragover'].forEach(name => {
            dropzone.addEventListener(name, (e) => {
                e.preventDefault();
                e.stopPropagation();
                dropzone.classList.add('border-primary', 'bg-light');
            });
        });
        ['dragleave', 'drop'].forEach(name => {
            dropzone.addEventListener(name, (e) => {
                e.preventDefault();
                e.stopPropagation();
                dropzone.classList.remove('border-primary', 'bg-light');
            });
        });
        dropzone.addEventListener('drop', (e) => {
            const dt = e.dataTransfer;
            if (dt && dt.files && dt.files.length > 0) {
                processSelectedFiles(dt.files);
            }
        });
    }

    if (postForm) {
        postForm.addEventListener('submit', async function(e) {
            e.preventDefault();

            const submitBtn = postForm.querySelector('button[type="submit"]');
            if (submitBtn) {
                submitBtn.disabled = true;
                submitBtn.dataset.origHtml = submitBtn.innerHTML;
                submitBtn.innerHTML = '<span class="spinner-border spinner-border-sm me-2"></span> Publishing...';
            }

            const title = document.getElementById('adTitle')?.value.trim() || 'Untitled Listing';
            const priceVal = document.getElementById('price')?.value.trim() || '0';
            const isNegotiable = document.getElementById('negotiable')?.checked || false;
            const categorySelect = document.getElementById('category');
            const categoryText = categorySelect ? categorySelect.options[categorySelect.selectedIndex]?.text : 'General';
            const categoryVal = categorySelect ? categorySelect.value : 'cars';

            const subcategorySelect = document.getElementById('subcategory');
            const subcategoryText = (subcategorySelect && subcategorySelect.selectedIndex > 0) ? subcategorySelect.options[subcategorySelect.selectedIndex].text : '';

            // Condition
            const condRadio = document.querySelector('input[name="itemCondition"]:checked');
            const condVal = condRadio ? condRadio.value : 'used';
            const condText = condVal === 'new' ? 'Brand New' : (condVal === 'reconditioned' ? 'Reconditioned' : 'Used');

            const city = document.getElementById('city')?.value.trim() || '';
            const districtSelect = document.getElementById('district');
            const district = districtSelect ? (districtSelect.options[districtSelect.selectedIndex]?.text || districtSelect.value || 'Colombo').trim() : 'Colombo';
            const description = document.getElementById('description')?.value.trim() || '';
            const isFeatured = document.getElementById('pkgFeatured')?.checked;

            // Logged-in customer owner linkage
            let currentUser = null;
            try { currentUser = JSON.parse(localStorage.getItem('currentUser') || 'null'); } catch (err) {}

            // Seller Info
            const sellerName = document.getElementById('sellerName')?.value.trim() || currentUser?.name || 'Seller';
            const sellerPhone = document.getElementById('sellerPhone')?.value.trim() || currentUser?.phone || '077 123 4567';
            const sellerEmail = document.getElementById('sellerEmail')?.value.trim() || currentUser?.email || '';
            const sellerWhatsapp = document.getElementById('sellerWhatsapp')?.value.trim() || sellerPhone;
            const hidePhone = document.getElementById('hidePhone')?.checked || false;

            // Default image fallback by category if no image uploaded
            let defaultImage = 'https://images.unsplash.com/photo-1550009158-9ebf69173e03?auto=format&fit=crop&w=600&q=80';
            if (categoryVal === 'cars') {
                defaultImage = 'https://images.unsplash.com/photo-1619682817481-e994891cd1f5?auto=format&fit=crop&w=600&q=80';
            } else if (categoryVal === 'property') {
                defaultImage = 'https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=600&q=80';
            } else if (categoryVal === 'mobile') {
                defaultImage = 'https://images.unsplash.com/photo-1695048133142-1a20484d2569?auto=format&fit=crop&w=600&q=80';
            } else if (categoryVal === 'electronics') {
                defaultImage = 'https://images.unsplash.com/photo-1517336714731-489689fd1ca8?auto=format&fit=crop&w=600&q=80';
            }

            let formattedPrice = isNaN(priceVal) ? priceVal : ('Rs. ' + Number(priceVal).toLocaleString());
            if (isNegotiable) {
                formattedPrice += ' (Negotiable)';
            }
            const locationStr = city ? `${city}, ${district}` : district;
            const finalImages = (uploadedImages.length > 0) ? uploadedImages.filter(Boolean) : [defaultImage];

            let dbPre = JSON.parse(localStorage.getItem('classifiedDB') || '{}');
            const nextNumPre = Number(dbPre.nextAdNumber || 1005);

            const newAd = {
                id: 'ad_' + Date.now(),
                adNumber: 'AD-' + nextNumPre,
                title: title,
                price: formattedPrice,
                rawPrice: priceVal,
                category: categoryText,
                subcategory: subcategoryText,
                categoryKey: categoryVal,
                location: locationStr,
                city: city,
                district: district,
                image: finalImages[0],
                images: finalImages,
                description: description,
                condition: condText,
                negotiable: isNegotiable,
                sellerName: sellerName,
                sellerPhone: sellerPhone,
                sellerEmail: sellerEmail,
                sellerWhatsapp: sellerWhatsapp,
                hidePhone: hidePhone,
                ownerId: currentUser?.id || null,
                ownerUsername: currentUser?.username || '',
                sellerType: currentUser?.accountType || 'personal',
                featured: !!isFeatured,
                package: isFeatured ? 'featured' : 'free',
                status: 'Approved',
                postedTime: 'Just now',
                views: 0,
                createdAt: new Date().toISOString()
            };

            // Save to separate server database (data/database.json) — server assigns authoritative sequential adNumber
            if (window.location.protocol !== 'file:') {
                try {
                    const serverAdPayload = { ...newAd };
                    delete serverAdPayload.adNumber;
                    const res = await fetch('/api/ads', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify(serverAdPayload)
                    });
                    if (res.ok) {
                        const resJson = await res.json();
                        if (resJson && resJson.ad && resJson.ad.adNumber) {
                            newAd.adNumber = resJson.ad.adNumber;
                        }
                    }
                } catch (err) {}
            }

            // Save to publishedAds array
            const existingAds = JSON.parse(localStorage.getItem('publishedAds') || '[]');
            existingAds.unshift(newAd);
            localStorage.setItem('publishedAds', JSON.stringify(existingAds));

            // Sync to classifiedDB
            let db = JSON.parse(localStorage.getItem('classifiedDB') || '{"ads":[],"users":[],"categories":[],"locations":[],"bookings":[]}');
            if (!db.ads) db.ads = [];
            db.ads.unshift({ ...newAd });
            db.nextAdNumber = Math.max(Number(db.nextAdNumber || 1005), nextNumPre + 1);

            if (!db.bookings) db.bookings = [];
            const todayStr = new Date().toISOString().split('T')[0];
            const nextMonthStr = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
            const priceNum = Number(String(priceVal).replace(/[^0-9]/g, '')) || 0;

            db.bookings.push({
                id: Date.now(),
                adId: newAd.id,
                client: newAd.sellerName,
                title: newAd.title,
                contact: newAd.sellerPhone + (newAd.sellerEmail ? ` / ${newAd.sellerEmail}` : ''),
                slot: newAd.category || 'Classified Listing',
                startDate: todayStr,
                endDate: nextMonthStr,
                price: priceNum,
                status: 'Confirmed'
            });

            localStorage.setItem('classifiedDB', JSON.stringify(db));
            notifyLiveSync();

            alert('Congratulations! Your ad has been published successfully and saved to the database.');
            if (currentUser && currentUser.username) {
                window.location.href = 'customer-dashboard.html?posted=1';
            } else {
                window.location.href = isFeatured ? 'index.html#featured' : 'index.html#latest';
            }
        });
    }
}

// Database initialization and default seeding
function initDB() {
    if (!localStorage.getItem('classifiedDB')) {
        const defaultAds = [
            {
                id: 'ad_101',
                title: 'Toyota Prius 2018 Safety Sense',
                category: 'Cars & Vehicles',
                price: 'Rs. 8,500,000',
                contact: '0771234567',
                description: 'Excellent condition Prius 2018 Safety Sense, low mileage, single owner.',
                image: 'https://images.unsplash.com/photo-1619682817481-e994891cd1f5?auto=format&fit=crop&w=600&q=80',
                status: 'Approved',
                location: 'Colombo',
                postedTime: '2 hours ago',
                featured: true
            },
            {
                id: 'ad_102',
                title: 'iPhone 15 Pro Max 256GB Natural Titanium',
                category: 'Mobile Phones',
                price: 'Rs. 345,000',
                contact: '0777654321',
                description: 'Brand new condition, full set with box, original apple care warranty remaining.',
                image: 'https://images.unsplash.com/photo-1695048133142-1a20484d2569?auto=format&fit=crop&w=600&q=80',
                status: 'Approved',
                location: 'Kandy',
                postedTime: '5 hours ago',
                featured: true
            },
            {
                id: 'ad_103',
                title: 'Luxury 3BR Apartment in Rajagiriya',
                category: 'Property',
                price: 'Rs. 42,000,000',
                contact: '0711122334',
                description: 'Fully furnished luxury apartment, 3 bedrooms, swimming pool, gym access, 24/7 security.',
                image: 'https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=600&q=80',
                status: 'Approved',
                location: 'Rajagiriya',
                postedTime: '1 day ago',
                featured: true
            },
            {
                id: 'ad_104',
                title: 'MacBook Air M2 8GB / 256GB Space Gray',
                category: 'Electronics',
                price: 'Rs. 280,000',
                contact: '0755556666',
                description: 'Space gray MacBook Air with Apple M2 chip. Barely used, battery health 100%.',
                image: 'https://images.unsplash.com/photo-1517336714731-489689fd1ca8?auto=format&fit=crop&w=600&q=80',
                status: 'Approved',
                location: 'Gampaha',
                postedTime: '1 day ago',
                featured: true
            },
            {
                id: 'ad_105',
                title: 'Sony WH-1000XM5 Wireless Headphones',
                category: 'Electronics',
                price: 'Rs. 85,000',
                contact: '0772223334',
                description: 'Sony flagship noise cancelling wireless headphones, brand new boxed with warranty.',
                image: 'https://images.unsplash.com/photo-1550009158-9ebf69173e03?auto=format&fit=crop&w=600&q=80',
                status: 'Approved',
                location: 'Dehiwala',
                postedTime: '10 mins ago',
                featured: false
            },
            {
                id: 'ad_106',
                title: 'Yamaha FZ Version 3.0 Motorbike',
                category: 'Cars & Vehicles',
                price: 'Rs. 720,000',
                contact: '0779998887',
                description: 'Yamaha FZ v3.0, mileage 15000km, showroom condition, clear documents.',
                image: 'https://images.unsplash.com/photo-1584345604476-8ec5e12e42dd?auto=format&fit=crop&w=600&q=80',
                status: 'Approved',
                location: 'Kurunegala',
                postedTime: '35 mins ago',
                featured: false
            },
            {
                id: 'ad_107',
                title: 'Teak Wood 5-Seater Sofa Set',
                category: 'General',
                price: 'Rs. 110,000',
                contact: '0722221111',
                description: 'Genuine teak wood sofa set with cushions, extremely durable and elegant design.',
                image: 'https://images.unsplash.com/photo-1555041469-a586c61ea9bc?auto=format&fit=crop&w=600&q=80',
                status: 'Approved',
                location: 'Moratuwa',
                postedTime: '1 hr ago',
                featured: false
            },
            {
                id: 'ad_108',
                title: 'Nike Air Max Red Edition (Brand New)',
                category: 'Fashion',
                price: 'Rs. 24,500',
                contact: '0773334445',
                description: 'Brand new Nike Air Max sneakers, red edition, size 42, imported from USA.',
                image: 'https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=600&q=80',
                status: 'Approved',
                location: 'Negombo',
                postedTime: '2 hrs ago',
                featured: false
            }
        ];
        
        const defaultUsers = [
            { id: 1, name: 'Admin', email: 'admin@gopagez.lk', username: 'admin', password: '12345', phone: '0771234567', role: 'Admin', accountType: 'business', companyName: 'go PAGEZ Admin Office' },
            { id: 2, name: 'Kasun Perera', email: 'seller@gopagez.lk', username: 'kasun', password: '123456', phone: '0777654321', role: 'Advertiser', accountType: 'business', companyName: 'Premier Auto Trading', location: 'Colombo' },
            { id: 3, name: 'John Doe', email: 'john@example.com', username: 'johndoe', password: '123456', phone: '0711122334', role: 'Member', accountType: 'personal', location: 'Kandy' }
        ];

        const db = {
            ads: defaultAds.map((a, idx) => ({ ...a, adNumber: 'AD-' + (1001 + idx) })),
            users: defaultUsers,
            categories: DEFAULT_CATEGORY_OBJECTS,
            locations: DEFAULT_LOCATIONS,
            nextAdNumber: 1001 + defaultAds.length,
            bookings: [],
            quotations: []
        };
        localStorage.setItem('classifiedDB', JSON.stringify(db));
        
        // Also populate publishedAds
        const pubAds = db.ads.map(ad => ({
            id: ad.id,
            adNumber: ad.adNumber,
            title: ad.title,
            price: ad.price,
            category: ad.category,
            categoryKey: ad.category.split(' > ')[0].toLowerCase().trim(),
            location: ad.location,
            image: ad.image,
            description: ad.description,
            package: ad.featured ? 'featured' : 'free',
            postedTime: ad.postedTime
        }));
        localStorage.setItem('publishedAds', JSON.stringify(pubAds));
    }

    // Clear legacy promo offers cache
    try {
        localStorage.removeItem('siteOffers');
        localStorage.removeItem('siteOffers_initialized');
    } catch(e) {}

    if (!localStorage.getItem('siteCustomConfig')) {
        const defaultSiteConfig = {
            siteName: "go PAGEZ",
            siteTagline: "Sri Lanka's #1 Classifieds Marketplace",
            primaryColor: "#FA7B17",
            accentColor: "#1E4BB8",
            logoUrl: "images/logo.png",
            logoHeight: 38,
            faviconUrl: "images/logo.png",
            defaultTheme: "light",
            fontFamily: "'Plus Jakarta Sans', sans-serif",
            borderRadius: 12,
            cardShadow: "soft",
            heroBgType: "gradient",
            heroBgOverlayColor: "#0b1120",
            heroBgOverlayOpacity: 65,
            heroHeightPreset: "medium",
            heroHeight: 480,
            heroPaddingTop: 90,
            heroPaddingBottom: 130,
            heroBadgeText: "Sri Lanka's #1 Online Marketplace",
            heroHeadline: "Buy, Sell & Find Anything",
            heroHighlight: "Near You",
            heroSubtitle: "Discover thousands of verified listings in vehicles, property, electronics and more on go PAGEZ.",
            searchPlaceholder: "What are you looking for? (e.g. Toyota, iPhone, Land...)",
            defaultLocation: "All Sri Lanka",
            stat1Num: "120K+",
            stat1Lbl: "Active Listings",
            stat2Num: "45K+",
            stat2Lbl: "Happy Sellers",
            stat3Num: "9",
            stat3Lbl: "Categories",
            stat4Num: "100%",
            stat4Lbl: "Free to Post",
            statsAutoUpdate: true,
            toggleCategories: true,
            toggleFeatured: true,
            toggleRealEstate: true,
            toggleBanners: true,
            toggleRecent: true,
            toggleAppBanner: true,
            contactPhone: "+94 77 123 4567",
            contactWhatsapp: "+94 77 123 4567",
            contactEmail: "support@gopagez.lk",
            contactAddress: "124 Galle Road, Colombo 03, Sri Lanka",
            workingHours: "Monday - Saturday: 8:30 AM - 6:00 PM",
            socialFb: "https://facebook.com/gopagez",
            socialInsta: "https://instagram.com/gopagez",
            socialYt: "https://youtube.com/@gopagez",
            socialTwitter: "https://x.com/gopagez",
            enableFloatingWa: true,
            maintenanceMode: false,
            maxImages: 5,
            maxFileSize: 5,
            adApprovalPolicy: "auto",
            enableWatermark: true,
            footerCopyright: "© 2026 go PAGEZ. Sri Lanka's Leading Classifieds Marketplace. All rights reserved.",
            footerAbout: "go PAGEZ is Sri Lanka's fastest growing digital classifieds network. Buy and sell vehicles, properties, electronics, jobs, and services securely."
        };
        localStorage.setItem('siteCustomConfig', JSON.stringify(defaultSiteConfig));
    }
}

// ======================================================
// CATEGORY FILTER & SEARCH ENGINE (ALL-ADS.HTML)
// ======================================================
const DEFAULT_LOCATIONS = [
    { district: 'Colombo', cities: ['Colombo 01', 'Colombo 03', 'Nugegoda', 'Dehiwala', 'Maharagama', 'Rajagiriya', 'Battaramulla', 'Kotte', 'Moratuwa', 'Mount Lavinia'] },
    { district: 'Gampaha', cities: ['Gampaha', 'Negombo', 'Kadawatha', 'Kelaniya', 'Wattala', 'Ja-Ela', 'Minuwangoda'] },
    { district: 'Kandy', cities: ['Kandy', 'Peradeniya', 'Katugastota', 'Gampola', 'Kundasale'] },
    { district: 'Galle', cities: ['Galle', 'Hikkaduwa', 'Ambalangoda', 'Unawatuna', 'Elpitiya'] },
    { district: 'Kurunegala', cities: ['Kurunegala', 'Kuliyapitiya', 'Narammala', 'Pannala', 'Wariyapola'] },
    { district: 'Kalutara', cities: ['Kalutara', 'Panadura', 'Horana', 'Beruwala', 'Aluthgama'] },
    { district: 'Matara', cities: ['Matara', 'Weligama', 'Akuressa', 'Dikwella'] },
    { district: 'Anuradhapura', cities: ['Anuradhapura', 'Kekirawa', 'Thambuttegama'] },
    { district: 'Jaffna', cities: ['Jaffna', 'Chavakachcheri', 'Nallur', 'Point Pedro'] },
    { district: 'Ratnapura', cities: ['Ratnapura', 'Embilipitiya', 'Balangoda', 'Pelmadulla'] }
];

function getSiteLocations() {
    try {
        const db = JSON.parse(localStorage.getItem('classifiedDB') || '{}');
        if (Array.isArray(db.locations) && db.locations.length > 0) {
            return db.locations.map(loc => ({
                district: (loc.district || '').trim(),
                cities: Array.isArray(loc.cities) ? loc.cities.map(c => String(c).trim()).filter(Boolean) : []
            })).filter(l => l.district);
        }
    } catch (e) {}
    return DEFAULT_LOCATIONS.map(l => ({ district: l.district, cities: [...l.cities] }));
}

function getCitiesForDistrict(districtName) {
    const locs = getSiteLocations();
    if (!districtName) {
        const set = new Set();
        locs.forEach(l => l.cities.forEach(c => set.add(c)));
        return Array.from(set);
    }
    const lower = districtName.trim().toLowerCase();
    const found = locs.find(l => l.district.toLowerCase() === lower);
    return found ? [...found.cities] : [];
}

function populateCityDatalist(datalistId, districtName) {
    const dl = document.getElementById(datalistId);
    if (!dl) return;
    const cities = getCitiesForDistrict(districtName);
    dl.innerHTML = cities.map(c => `<option value="${escapeHtml(c)}">`).join('');
}

function populateCitySelect(selectId, districtName, selectedCity = '', allLabel = 'All Cities') {
    const sel = document.getElementById(selectId);
    if (!sel) return;
    const cur = selectedCity || sel.value;
    const cities = getCitiesForDistrict(districtName);
    sel.innerHTML = `<option value="">${escapeHtml(allLabel)}</option>` + cities.map(c => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join('');
    if (cur && cities.some(c => c.toLowerCase() === cur.toLowerCase())) {
        const match = cities.find(c => c.toLowerCase() === cur.toLowerCase());
        sel.value = match;
    }
}

function renderDynamicLocations() {
    const locs = getSiteLocations();

    // 1. District selects across pages
    const districtConfigs = [
        { id: 'heroSearchDistrict', placeholder: 'All Districts' },
        { id: 'searchDistrict', placeholder: 'All Districts' },
        { id: 'filterDistrict', placeholder: 'All Districts' },
        { id: 'mFilterDistrict', placeholder: 'All Districts' },
        { id: 'district', placeholder: 'Select District', disabledPlaceholder: true },
        { id: 'qpDistrict', placeholder: '' },
        { id: 'editDistrict', placeholder: '' },
        { id: 'location', placeholder: '' }
    ];

    districtConfigs.forEach(cfg => {
        const sel = document.getElementById(cfg.id);
        if (!sel) return;
        const cur = sel.value;
        let opts = '';
        if (cfg.placeholder) {
            opts += `<option value=""${cfg.disabledPlaceholder && !cur ? ' selected disabled' : ''}>${escapeHtml(cfg.placeholder)}</option>`;
        }
        opts += locs.map(l => `<option value="${escapeHtml(l.district)}">${escapeHtml(l.district)}</option>`).join('');
        sel.innerHTML = opts;
        if (cur) {
            const match = locs.find(l => l.district.toLowerCase() === cur.toLowerCase());
            if (match) sel.value = match.district;
        }
    });

    // 2. Wire District -> City bindings
    const pairs = [
        { dist: 'heroSearchDistrict', cityDatalist: 'heroCityDatalist', citySelect: 'heroSearchCity' },
        { dist: 'searchDistrict', cityDatalist: 'searchCityDatalist', citySelect: 'searchCity' },
        { dist: 'filterDistrict', cityDatalist: 'filterCityDatalist', citySelect: 'filterCity' },
        { dist: 'mFilterDistrict', cityDatalist: 'mFilterCityDatalist', citySelect: 'mFilterCity' },
        { dist: 'district', cityDatalist: 'postAdCityDatalist', citySelect: null },
        { dist: 'qpDistrict', cityDatalist: 'qpCityDatalist', citySelect: null },
        { dist: 'editDistrict', cityDatalist: 'editCityDatalist', citySelect: null }
    ];

    pairs.forEach(p => {
        const dEl = document.getElementById(p.dist);
        const refresh = () => {
            const dVal = dEl ? dEl.value : '';
            if (p.cityDatalist) populateCityDatalist(p.cityDatalist, dVal);
            if (p.citySelect) populateCitySelect(p.citySelect, dVal);
        };
        refresh();
        if (dEl && !dEl.dataset.locBound) {
            dEl.dataset.locBound = '1';
            dEl.addEventListener('change', refresh);
        }
    });

    // 3. Combined location datalist (Districts + Cities) for free-text inputs
    const combinedDl = document.getElementById('allLocationsDatalist');
    if (combinedDl) {
        const items = [];
        locs.forEach(l => {
            items.push(l.district);
            l.cities.forEach(c => items.push(c));
        });
        combinedDl.innerHTML = Array.from(new Set(items)).map(x => `<option value="${escapeHtml(x)}">`).join('');
    }
}
window.renderDynamicLocations = renderDynamicLocations;
window.getSiteLocations = getSiteLocations;
window.populateCityDatalist = populateCityDatalist;
window.populateCitySelect = populateCitySelect;

const DEFAULT_CATEGORY_OBJECTS = [
    { key: 'cars', name: 'Cars & Vehicles', icon: 'fa-solid fa-car', color: '#2563eb', subcategories: subcategoriesData.cars },
    { key: 'property', name: 'Property', icon: 'fa-solid fa-house', color: '#16a34a', subcategories: subcategoriesData.property },
    { key: 'electronics', name: 'Electronics', icon: 'fa-solid fa-laptop', color: '#0284c7', subcategories: subcategoriesData.electronics },
    { key: 'mobile', name: 'Mobile Phones', icon: 'fa-solid fa-mobile-screen-button', color: '#d97706', subcategories: subcategoriesData.mobile },
    { key: 'jobs', name: 'Jobs', icon: 'fa-solid fa-briefcase', color: '#dc2626', subcategories: subcategoriesData.jobs },
    { key: 'fashion', name: 'Fashion', icon: 'fa-solid fa-shirt', color: '#64748b', subcategories: subcategoriesData.fashion },
    { key: 'pets', name: 'Pets', icon: 'fa-solid fa-paw', color: '#059669', subcategories: subcategoriesData.pets },
    { key: 'services', name: 'Services', icon: 'fa-solid fa-screwdriver-wrench', color: '#7c3aed', subcategories: subcategoriesData.services },
    { key: 'home', name: 'Home & Living', icon: 'fa-solid fa-couch', color: '#ea580c', subcategories: subcategoriesData.home }
];

function getSiteCategories() {
    let raw = [];
    try {
        const db = JSON.parse(localStorage.getItem('classifiedDB') || '{}');
        if (Array.isArray(db.categories) && db.categories.length > 0) raw = db.categories;
    } catch (e) {}

    if (raw.length === 0) return DEFAULT_CATEGORY_OBJECTS.map(c => ({ ...c }));

    return raw.map((item, idx) => {
        if (typeof item === 'string') {
            const key = normalizeCategoryKey(item) || ('cat_' + idx);
            const fallback = DEFAULT_CATEGORY_OBJECTS.find(d => d.key === key);
            return {
                key,
                name: item,
                icon: fallback?.icon || 'fa-solid fa-tag',
                color: fallback?.color || '#fa7b17',
                subcategories: fallback?.subcategories || subcategoriesData[key] || []
            };
        }
        const name = item.name || 'Category';
        const key = (item.key || normalizeCategoryKey(name) || ('cat_' + idx)).toLowerCase();
        const fallback = DEFAULT_CATEGORY_OBJECTS.find(d => d.key === key);
        const subs = Array.isArray(item.subcategories) ? item.subcategories : (fallback?.subcategories || subcategoriesData[key] || []);
        subcategoriesData[key] = subs;
        return {
            key,
            name,
            icon: item.icon || fallback?.icon || 'fa-solid fa-tag',
            color: item.color || fallback?.color || '#fa7b17',
            subcategories: subs
        };
    });
}

function getAllCategoriesWithAll() {
    return [{ key: 'all', name: 'All Categories', icon: 'fa-solid fa-border-all', color: '#fa7b17', subcategories: [] }, ...getSiteCategories()];
}

function renderCategoryIconHtml(iconStr, extraStyle = '') {
    const ic = (iconStr || 'fa-solid fa-tag').trim();
    if (ic.startsWith('http://') || ic.startsWith('https://') || ic.startsWith('data:image/')) {
        return `<img src="${escapeHtml(ic)}" alt="icon" style="width:28px;height:28px;object-fit:contain;${extraStyle}">`;
    }
    return `<i class="${escapeHtml(ic)}" style="${extraStyle}"></i>`;
}

function renderDynamicCategories() {
    const cats = getSiteCategories();
    const pubAds = JSON.parse(localStorage.getItem('publishedAds') || '[]');

    // Sync subcategoriesData dictionary with custom categories
    cats.forEach(c => {
        if (Array.isArray(c.subcategories)) {
            subcategoriesData[c.key] = c.subcategories;
        }
    });

    // 1. Homepage Explore Categories Grid
    const grid = document.getElementById('categoriesGrid');
    if (grid) {
        grid.innerHTML = cats.map((c, idx) => {
            const count = pubAds.filter(ad => (ad.categoryKey || normalizeCategoryKey(ad.category)) === c.key).length;
            const color = c.color || '#fa7b17';
            return `
                <div class="col-6 col-md-4 col-lg-3" data-aos="fade-up" data-aos-delay="${Math.min(idx * 40, 400)}">
                    <a href="all-ads.html?category=${encodeURIComponent(c.key)}" class="card h-100 border-0 shadow-sm p-3 text-center category-card bg-body">
                        <div class="cat-icon-wrap" style="background:${color}1a; color:${color};">${renderCategoryIconHtml(c.icon)}</div>
                        <h6 class="fw-bold mb-1">${escapeHtml(c.name)}</h6>
                        <div class="count-badge">${count} ${count === 1 ? 'Ad' : 'Ads'}</div>
                    </a>
                </div>
            `;
        }).join('');
    }

    // 2. Category dropdowns on index, all-ads, post-ad, customer-dashboard
    ['heroSearchCategorySelect', 'searchCategory'].forEach(selId => {
        const sel = document.getElementById(selId);
        if (!sel) return;
        const cur = sel.value;
        sel.innerHTML = `<option value="">All Categories</option>` + cats.map(c => `<option value="${escapeHtml(c.key)}">${escapeHtml(c.name)}</option>`).join('');
        if (cur) sel.value = cur;
    });

    ['category', 'qpCategory', 'editCategory'].forEach(selId => {
        const sel = document.getElementById(selId);
        if (!sel) return;
        const cur = sel.value;
        const placeholder = selId === 'category' ? '<option value="" selected disabled>Select Category</option>' : '';
        sel.innerHTML = placeholder + cats.map(c => `<option value="${escapeHtml(c.key)}">${escapeHtml(c.name)}</option>`).join('');
        if (cur && cats.some(c => c.key === cur)) sel.value = cur;
    });

    // 3. Footer categories list (with icons)
    const footerList = document.getElementById('footerCategoriesList');
    if (footerList) {
        footerList.innerHTML = cats.slice(0, 8).map(c => `<li><a href="all-ads.html?category=${encodeURIComponent(c.key)}" class="text-reset text-decoration-none d-inline-flex align-items-center gap-2"><i class="${escapeHtml(c.icon && !c.icon.startsWith('http') && !c.icon.startsWith('data:') ? c.icon : 'fa-solid fa-tag')}" style="color:${escapeHtml(c.color || '#fa7b17')}; width:16px;"></i><span>${escapeHtml(c.name)}</span></a></li>`).join('');
    }

    // 4. Refresh sidebar if on all-ads.html
    if (document.getElementById('desktopCatList') || document.getElementById('mobileCatList')) {
        renderCategoryFilterSidebar();
    }
}

const ALL_CATEGORIES = getAllCategoriesWithAll();

let activeFilterCategory = 'all';
let activeFilterSubcategory = '';

function normalizeCategoryKey(catStr) {
    if (!catStr) return 'all';
    const s = String(catStr).toLowerCase();
    if (s.includes('car') || s.includes('vehicle') || s.includes('auto') || s.includes('bike')) return 'cars';
    if (s.includes('property') || s.includes('house') || s.includes('land') || s.includes('apartment') || s.includes('rent')) return 'property';
    if (s.includes('electronic') || s.includes('laptop') || s.includes('tv') || s.includes('camera') || s.includes('appliance')) return 'electronics';
    if (s.includes('mobile') || s.includes('phone') || s.includes('tablet') || s.includes('sim')) return 'mobile';
    if (s.includes('job') || s.includes('career') || s.includes('vacancy')) return 'jobs';
    if (s.includes('fashion') || s.includes('clothing') || s.includes('shoe') || s.includes('watch') || s.includes('bag')) return 'fashion';
    if (s.includes('pet') || s.includes('dog') || s.includes('cat') || s.includes('bird')) return 'pets';
    if (s.includes('service') || s.includes('repair') || s.includes('class')) return 'services';
    if (s.includes('home') || s.includes('furniture') || s.includes('kitchen') || s.includes('living')) return 'home';
    return s.replace(/[^a-z0-9]/g, '');
}

function initAdsPageFilters() {
    const listingsContainer = document.getElementById('listingsContainer');
    if (!listingsContainer) return;

    // Parse URL query params
    const params = new URLSearchParams(window.location.search);
    const paramCat = params.get('category');
    const paramSub = params.get('subcategory');
    const paramQ = params.get('q');
    const paramLoc = params.get('location');
    const paramDistrict = params.get('district');
    const paramCity = params.get('city');
    const paramMin = params.get('price_min');
    const paramMax = params.get('price_max');

    renderDynamicLocations();

    if (paramCat) {
        activeFilterCategory = normalizeCategoryKey(paramCat);
    }
    if (paramSub) {
        activeFilterSubcategory = paramSub;
    }

    // Populate search header inputs if present
    const qInput = document.getElementById('searchInput');
    if (qInput && paramQ) qInput.value = paramQ;

    const locInput = document.getElementById('searchLocation');
    if (locInput && paramLoc) locInput.value = paramLoc;

    const distSelect = document.getElementById('searchDistrict');
    const filterDistSelect = document.getElementById('filterDistrict');
    const mFilterDistSelect = document.getElementById('mFilterDistrict');
    if (paramDistrict) {
        if (distSelect) distSelect.value = paramDistrict;
        if (filterDistSelect) filterDistSelect.value = paramDistrict;
        if (mFilterDistSelect) mFilterDistSelect.value = paramDistrict;
        populateCityDatalist('searchCityDatalist', paramDistrict);
        populateCitySelect('filterCity', paramDistrict);
        populateCitySelect('mFilterCity', paramDistrict);
    }

    const cityInput = document.getElementById('searchCity');
    const filterCity = document.getElementById('filterCity');
    const mFilterCity = document.getElementById('mFilterCity');
    if (paramCity) {
        if (cityInput) cityInput.value = paramCity;
        if (filterCity) filterCity.value = paramCity;
        if (mFilterCity) mFilterCity.value = paramCity;
    }

    const catSelect = document.getElementById('searchCategory');
    if (catSelect && paramCat) catSelect.value = activeFilterCategory;

    const priceMin = document.getElementById('priceMin');
    if (priceMin && paramMin) priceMin.value = paramMin;

    const priceMax = document.getElementById('priceMax');
    if (priceMax && paramMax) priceMax.value = paramMax;

    // Sync desktop and mobile filter controls
    const syncPair = (id1, id2, prop) => {
        const el1 = document.getElementById(id1);
        const el2 = document.getElementById(id2);
        if (el1 && el2) {
            el1.addEventListener('change', () => { el2[prop] = el1[prop]; applyFilters(); });
            el2.addEventListener('change', () => { el1[prop] = el2[prop]; applyFilters(); });
            if (prop === 'value') {
                el1.addEventListener('input', () => { el2[prop] = el1[prop]; applyFilters(); });
                el2.addEventListener('input', () => { el1[prop] = el2[prop]; applyFilters(); });
            }
        }
    };
    syncPair('priceMin', 'mPriceMin', 'value');
    syncPair('priceMax', 'mPriceMax', 'value');
    syncPair('sellerIndividual', 'mSellerMem', 'checked');
    syncPair('sellerBusiness', 'mSellerBiz', 'checked');
    syncPair('condBrandNew', 'mCondBrandNew', 'checked');
    syncPair('condUsed', 'mCondUsed', 'checked');

    // Sync District & City across top search bar, desktop sidebar, and mobile drawer
    const syncDistrictControls = (src) => {
        const val = src ? src.value : '';
        [distSelect, filterDistSelect, mFilterDistSelect].forEach(el => {
            if (el && el !== src) el.value = val;
        });
        populateCityDatalist('searchCityDatalist', val);
        populateCitySelect('filterCity', val);
        populateCitySelect('mFilterCity', val);
        applyFilters();
    };
    [distSelect, filterDistSelect, mFilterDistSelect].forEach(el => {
        if (el) el.addEventListener('change', () => syncDistrictControls(el));
    });

    const syncCityControls = (src) => {
        const val = src ? src.value : '';
        [cityInput, filterCity, mFilterCity].forEach(el => {
            if (el && el !== src) el.value = val;
        });
        applyFilters();
    };
    if (cityInput) cityInput.addEventListener('input', () => syncCityControls(cityInput));
    if (filterCity) filterCity.addEventListener('change', () => syncCityControls(filterCity));
    if (mFilterCity) mFilterCity.addEventListener('change', () => syncCityControls(mFilterCity));
    if (locInput) locInput.addEventListener('input', () => applyFilters());

    const sortSelect = document.getElementById('sortSelect');
    if (sortSelect) {
        sortSelect.addEventListener('change', () => applyFilters());
    }

    const searchInp = document.getElementById('searchInput');
    if (searchInp) {
        searchInp.addEventListener('input', () => applyFilters());
    }

    const searchCat = document.getElementById('searchCategory');
    if (searchCat) {
        searchCat.addEventListener('change', function() {
            activeFilterCategory = this.value ? normalizeCategoryKey(this.value) : 'all';
            activeFilterSubcategory = '';
            renderCategoryFilterSidebar();
            applyFilters();
        });
    }

    renderCategoryFilterSidebar();
    applyFilters();
}

function renderCategoryFilterSidebar() {
    const desktopEl = document.getElementById('desktopCatList');
    const mobileEl = document.getElementById('mobileCatList');
    if (!desktopEl && !mobileEl) return;

    const publishedAds = JSON.parse(localStorage.getItem('publishedAds') || '[]');
    const dynamicCats = getAllCategoriesWithAll();

    // Count ads per category
    const catCounts = { all: publishedAds.length };
    dynamicCats.forEach(c => {
        if (c.key !== 'all') {
            catCounts[c.key] = publishedAds.filter(ad => {
                const adCatKey = ad.categoryKey || normalizeCategoryKey(ad.category);
                return adCatKey === c.key;
            }).length;
        }
    });

    const generateHtml = (isMobile = false) => {
        return dynamicCats.map(cat => {
            const isActive = activeFilterCategory === cat.key;
            const count = catCounts[cat.key] || 0;
            const subcats = subcategoriesData[cat.key] || [];

            let subcatHtml = '';
            if (isActive && subcats.length > 0 && cat.key !== 'all') {
                subcatHtml = `
                    <div class="subcat-box">
                        <span class="subcat-chip ${activeFilterSubcategory === '' ? 'active' : ''}" onclick="selectSubcategory('')">All in ${cat.name}</span>
                        ${subcats.map(sub => {
                            const isSubActive = activeFilterSubcategory.toLowerCase() === sub.toLowerCase();
                            const escapedSub = sub.replace(/'/g, "\\'");
                            return `<span class="subcat-chip ${isSubActive ? 'active' : ''}" onclick="selectSubcategory('${escapedSub}')">${sub}</span>`;
                        }).join('')}
                    </div>
                `;
            }

            return `
                <div class="cat-item-wrapper mb-1">
                    <button type="button" class="cat-item-btn ${isActive ? 'active-cat' : ''}" onclick="selectCategory('${cat.key}')">
                        <span class="d-inline-flex align-items-center gap-2">${cat.icon && (cat.icon.startsWith('http') || cat.icon.startsWith('data:')) ? `<img src="${escapeHtml(cat.icon)}" style="width:16px;height:16px;object-fit:contain;">` : `<i class="${escapeHtml(cat.icon || 'fa-solid fa-tag')} ${isActive ? 'text-white' : ''}" style="${isActive ? '' : 'color:' + escapeHtml(cat.color || '#fa7b17')}"></i>`} <span>${escapeHtml(cat.name)}</span></span>
                        <span class="cat-count">${count}</span>
                    </button>
                    ${subcatHtml}
                </div>
            `;
        }).join('');
    };

    if (desktopEl) desktopEl.innerHTML = generateHtml(false);
    if (mobileEl) mobileEl.innerHTML = generateHtml(true);

    // Sync searchCategory select
    const searchCat = document.getElementById('searchCategory');
    if (searchCat && searchCat.value !== activeFilterCategory) {
        searchCat.value = activeFilterCategory === 'all' ? '' : activeFilterCategory;
    }
}

function selectCategory(catKey) {
    activeFilterCategory = catKey;
    activeFilterSubcategory = '';
    
    // Sync search header dropdown
    const searchCat = document.getElementById('searchCategory');
    if (searchCat) {
        searchCat.value = catKey === 'all' ? '' : catKey;
    }

    renderCategoryFilterSidebar();
    applyFilters();
}

function selectSubcategory(subcat) {
    activeFilterSubcategory = subcat;
    renderCategoryFilterSidebar();
    applyFilters();
}

function handleTopSearch(e) {
    if (e) e.preventDefault();
    const catSelect = document.getElementById('searchCategory');
    if (catSelect) {
        activeFilterCategory = catSelect.value ? normalizeCategoryKey(catSelect.value) : 'all';
        activeFilterSubcategory = '';
    }
    renderCategoryFilterSidebar();
    applyFilters();
}

function applyFilters() {
    const listingsContainer = document.getElementById('listingsContainer');
    if (!listingsContainer) return;

    const publishedAds = JSON.parse(localStorage.getItem('publishedAds') || '[]');

    // Get filter values
    const query = (document.getElementById('searchInput')?.value || '').toLowerCase().trim();
    const location = (document.getElementById('searchLocation')?.value || '').toLowerCase().trim();
    const districtFilter = (document.getElementById('searchDistrict')?.value || document.getElementById('filterDistrict')?.value || '').toLowerCase().trim();
    const cityFilter = (document.getElementById('searchCity')?.value || document.getElementById('filterCity')?.value || '').toLowerCase().trim();
    
    const minPriceVal = document.getElementById('priceMin')?.value || document.getElementById('mPriceMin')?.value || '';
    const maxPriceVal = document.getElementById('priceMax')?.value || document.getElementById('mPriceMax')?.value || '';
    const minPrice = minPriceVal !== '' ? Number(minPriceVal) : null;
    const maxPrice = maxPriceVal !== '' ? Number(maxPriceVal) : null;

    const allowIndividual = (document.getElementById('sellerIndividual')?.checked ?? true) && (document.getElementById('mSellerMem')?.checked ?? true);
    const allowBusiness = (document.getElementById('sellerBusiness')?.checked ?? true) && (document.getElementById('mSellerBiz')?.checked ?? true);

    const allowBrandNew = (document.getElementById('condBrandNew')?.checked ?? true) && (document.getElementById('mCondBrandNew')?.checked ?? true);
    const allowUsed = (document.getElementById('condUsed')?.checked ?? true) && (document.getElementById('mCondUsed')?.checked ?? true);

    const sortOption = document.getElementById('sortSelect')?.value || 'newest';

    const parseNumPrice = (priceStr) => {
        if (!priceStr) return 0;
        const cleaned = String(priceStr).replace(/[^0-9.]/g, '');
        return parseFloat(cleaned) || 0;
    };

    // Filter array
    let filtered = publishedAds.filter(ad => {
        // 1. Category Filter
        if (activeFilterCategory !== 'all') {
            const adCatKey = ad.categoryKey || normalizeCategoryKey(ad.category);
            if (adCatKey !== activeFilterCategory) return false;
        }

        // 2. Subcategory Filter
        if (activeFilterSubcategory) {
            const adSub = (ad.subcategory || '').toLowerCase();
            const targetSub = activeFilterSubcategory.toLowerCase();
            const adCatFull = (ad.category || '').toLowerCase();
            if (!adSub.includes(targetSub) && !adCatFull.includes(targetSub)) return false;
        }

        // 3. Search Query Filter (Title, Description, Category, Ad Number)
        if (query) {
            const title = (ad.title || '').toLowerCase();
            const desc = (ad.description || '').toLowerCase();
            const cat = (ad.category || '').toLowerCase();
            const adNum = (ad.adNumber || '').toLowerCase();
            const adId = String(ad.id || '').toLowerCase();
            if (!title.includes(query) && !desc.includes(query) && !cat.includes(query) && !adNum.includes(query) && !adId.includes(query)) return false;
        }

        // 4. Separate District, City, or Combined Location Filter
        const adDist = (ad.district || '').toLowerCase();
        const adCity = (ad.city || '').toLowerCase();
        const adLoc = (ad.location || '').toLowerCase();

        if (districtFilter) {
            if (!adDist.includes(districtFilter) && !adLoc.includes(districtFilter)) return false;
        }
        if (cityFilter) {
            if (!adCity.includes(cityFilter) && !adLoc.includes(cityFilter)) return false;
        }
        if (location) {
            if (!adLoc.includes(location) && !adDist.includes(location) && !adCity.includes(location)) return false;
        }

        // 5. Price Range Filter
        const adPriceNum = parseNumPrice(ad.price);
        if (minPrice !== null && !isNaN(minPrice) && minPrice > 0) {
            if (adPriceNum < minPrice) return false;
        }
        if (maxPrice !== null && !isNaN(maxPrice) && maxPrice > 0) {
            if (adPriceNum > maxPrice) return false;
        }

        // 6. Seller Type Filter
        if (!allowIndividual && (ad.sellerType === 'personal' || ad.accountType === 'personal' || (!ad.sellerType && !ad.accountType))) return false;
        if (!allowBusiness && (ad.sellerType === 'business' || ad.accountType === 'business')) return false;

        // 7. Condition Filter
        if (!allowBrandNew && ad.condition === 'Brand New') return false;
        if (!allowUsed && (ad.condition === 'Used' || ad.condition === 'Reconditioned' || !ad.condition)) return false;

        return true;
    });

    // Sort array
    if (sortOption === 'price_low') {
        filtered.sort((a, b) => parseNumPrice(a.price) - parseNumPrice(b.price));
    } else if (sortOption === 'price_high') {
        filtered.sort((a, b) => parseNumPrice(b.price) - parseNumPrice(a.price));
    } else if (sortOption === 'title_az') {
        filtered.sort((a, b) => (a.title || '').localeCompare(b.title || ''));
    }

    // Render results
    listingsContainer.innerHTML = '';
    const resultsCountEl = document.getElementById('resultsCountText');

    let categoryLabel = 'All Categories';
    if (activeFilterCategory !== 'all') {
        const found = getAllCategoriesWithAll().find(c => c.key === activeFilterCategory);
        if (found) categoryLabel = found.name;
    }
    if (activeFilterSubcategory) {
        categoryLabel += ` &bull; ${activeFilterSubcategory}`;
    }
    if (districtFilter || cityFilter || location) {
        const locParts = [cityFilter, districtFilter, location].filter(Boolean);
        categoryLabel += ` (${locParts.join(', ')})`;
    }

    if (resultsCountEl) {
        resultsCountEl.innerHTML = `Showing <strong>${filtered.length}</strong> Ads in <span class="text-primary fw-bold">${categoryLabel}</span>`;
    }

    if (filtered.length === 0) {
        listingsContainer.innerHTML = `
            <div class="col-12 text-center py-5 text-muted bg-white rounded-3 p-4 shadow-sm">
                <i class="fa-solid fa-filter-circle-xmark fs-1 mb-3 text-warning"></i>
                <h5 class="fw-bold">No ads match your criteria</h5>
                <p class="small mb-3">Try adjusting or clearing your category filters, price range, or search keyword.</p>
                <button class="btn btn-outline-primary btn-sm px-3" onclick="resetAllFilters()">
                    <i class="fa-solid fa-rotate-left me-1"></i> Clear Filters
                </button>
            </div>
        `;
    } else {
        filtered.forEach(ad => {
            const cardHtml = createBrowseCardHtml(ad);
            listingsContainer.insertAdjacentHTML('beforeend', cardHtml);
        });
    }

    // Toggle pagination visibility if results fit on single view
    const paginationNav = document.querySelector('nav[aria-label="Listings navigation"]');
    if (paginationNav) {
        paginationNav.style.display = filtered.length <= 8 ? 'none' : 'block';
    }
}

function resetAllFilters() {
    activeFilterCategory = 'all';
    activeFilterSubcategory = '';

    const qInput = document.getElementById('searchInput');
    if (qInput) qInput.value = '';

    const locInput = document.getElementById('searchLocation');
    if (locInput) locInput.value = '';

    ['searchDistrict', 'filterDistrict', 'mFilterDistrict', 'searchCity', 'filterCity', 'mFilterCity'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.value = '';
    });
    populateCityDatalist('searchCityDatalist', '');
    populateCitySelect('filterCity', '');
    populateCitySelect('mFilterCity', '');

    const catSelect = document.getElementById('searchCategory');
    if (catSelect) catSelect.value = '';

    const priceMin = document.getElementById('priceMin');
    if (priceMin) priceMin.value = '';
    const priceMax = document.getElementById('priceMax');
    if (priceMax) priceMax.value = '';

    const mPriceMin = document.getElementById('mPriceMin');
    if (mPriceMin) mPriceMin.value = '';
    const mPriceMax = document.getElementById('mPriceMax');
    if (mPriceMax) mPriceMax.value = '';

    ['sellerIndividual', 'sellerBusiness', 'condBrandNew', 'condUsed', 'mSellerMem', 'mSellerBiz', 'mCondBrandNew', 'mCondUsed'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.checked = true;
    });

    const sortSelect = document.getElementById('sortSelect');
    if (sortSelect) sortSelect.value = 'newest';

    renderCategoryFilterSidebar();
    applyFilters();
}

// Function to render published ads on Home Page & All Ads page
function loadPublishedAds() {
    let publishedAds = JSON.parse(localStorage.getItem('publishedAds') || '[]');
    const db = JSON.parse(localStorage.getItem('classifiedDB') || '{}');

    // Always prefer active approved ads from classifiedDB if present
    if (db.ads && Array.isArray(db.ads) && db.ads.length > 0) {
        publishedAds = db.ads
            .filter(ad => !ad.status || ad.status === 'Approved')
            .map(ad => ({
                ...ad,
                categoryKey: ad.categoryKey || normalizeCategoryKey(ad.category),
                images: ad.images || (ad.image ? [ad.image] : []),
                condition: ad.condition || 'Used',
                package: ad.featured ? 'featured' : (ad.package || 'free'),
                postedTime: ad.postedTime || 'Recently'
            }));
        localStorage.setItem('publishedAds', JSON.stringify(publishedAds));
    } else {
        publishedAds = publishedAds.filter(ad => !ad.status || ad.status === 'Approved');
    }
    
    // Select Home Page rows
    const featuredRow = document.getElementById('featuredAdsRow');
    const latestRow = document.getElementById('latestAdsRow');
    // Select All Ads page container
    const listingsContainer = document.getElementById('listingsContainer');

    // 1. Render on Home Page (index.html)
    if (latestRow) {
        latestRow.innerHTML = '';
        if (featuredRow) featuredRow.innerHTML = '';

        if (publishedAds.length === 0) {
            const emptyHtml = `<div class="col-12 text-center py-5 text-muted">
                <i class="fa-regular fa-folder-open fs-1 mb-3 text-secondary"></i>
                <p class="mb-0">No active ads found. Post a new ad to get started!</p>
            </div>`;
            latestRow.innerHTML = emptyHtml;
            if (featuredRow) featuredRow.innerHTML = emptyHtml;
        } else {
            // Render latest ads (all approved ads)
            publishedAds.forEach(ad => {
                const adCardHtml = createListingCardHtml(ad);
                latestRow.insertAdjacentHTML('beforeend', adCardHtml);
            });

            // Render featured ads
            const featuredAds = publishedAds.filter(ad => ad.package === 'featured');
            if (featuredRow) {
                if (featuredAds.length === 0) {
                    featuredRow.innerHTML = `<div class="col-12 text-center py-5 text-muted"><p>No featured ads currently.</p></div>`;
                } else {
                    featuredAds.forEach(ad => {
                        const adCardHtml = createListingCardHtml(ad);
                        featuredRow.insertAdjacentHTML('beforeend', adCardHtml);
                    });
                }
            }
        }
    }

    // 2. Render on All Ads page (all-ads.html) with full category filter engine
    if (listingsContainer) {
        initAdsPageFilters();
    }
}

// Banner ads have been permanently disabled
function renderBannerAds() {
    return;
}

// Floating Toast Notification Helper
function showFloatingToast(message, type = 'success') {
    let toast = document.getElementById('gpFloatingToast');
    if (!toast) {
        toast = document.createElement('div');
        toast.id = 'gpFloatingToast';
        toast.style.cssText = `
            position: fixed;
            bottom: 30px;
            left: 50%;
            transform: translateX(-50%) translateY(100px);
            z-index: 99999;
            background: #0f172a;
            color: #ffffff;
            padding: 12px 24px;
            border-radius: 50px;
            font-size: 14px;
            font-weight: 600;
            display: flex;
            align-items: center;
            gap: 10px;
            box-shadow: 0 10px 30px rgba(0,0,0,0.3);
            transition: transform 0.3s cubic-bezier(0.16, 1, 0.3, 1), opacity 0.3s;
            opacity: 0;
            pointer-events: none;
        `;
        document.body.appendChild(toast);
    }
    const icon = type === 'success' ? '<i class="fa-solid fa-circle-check text-success"></i>' : '<i class="fa-solid fa-circle-info text-info"></i>';
    toast.innerHTML = `${icon} <span>${message}</span>`;
    toast.style.opacity = '1';
    toast.style.transform = 'translateX(-50%) translateY(0)';

    clearTimeout(toast._hideTimeout);
    toast._hideTimeout = setTimeout(() => {
        toast.style.opacity = '0';
        toast.style.transform = 'translateX(-50%) translateY(100px)';
    }, 2800);
}

// Toggle Favorite / Saved Ads
function toggleAdFavorite(e, adId) {
    if (e) {
        e.preventDefault();
        e.stopPropagation();
    }
    let favorites = JSON.parse(localStorage.getItem('goPagezFavorites') || '[]');
    let isAdded = false;
    if (favorites.includes(adId)) {
        favorites = favorites.filter(id => id !== adId);
        isAdded = false;
    } else {
        favorites.push(adId);
        isAdded = true;
    }
    localStorage.setItem('goPagezFavorites', JSON.stringify(favorites));

    // Update all matching heart buttons on page
    const buttons = document.querySelectorAll(`button[data-id="${adId}"].like-btn`);
    buttons.forEach(btn => {
        btn.innerHTML = isAdded ? '<i class="fa-solid fa-heart text-danger"></i>' : '<i class="fa-regular fa-heart"></i>';
    });

    showFloatingToast(isAdded ? 'Listing saved to your favorites!' : 'Removed from favorites', isAdded ? 'success' : 'info');
}

// HTML Generator for Home Page Card
function createListingCardHtml(ad) {
    const detailLink = (ad.categoryKey === 'property' ? 'property-ad-details.html' : 'ad-details.html') + `?id=${encodeURIComponent(ad.id)}`;
    const isFeaturedBadge = ad.package === 'featured' ? '<span class="badge-featured"><i class="fa-solid fa-bolt me-1"></i> FEATURED</span>' : '';
    const subCatDisplay = ad.subcategory ? ` &bull; ${ad.subcategory}` : '';
    const condBadge = ad.condition ? `<span class="badge bg-secondary-subtle text-secondary me-1" style="font-size:10px;">${ad.condition}</span>` : '';

    const favorites = JSON.parse(localStorage.getItem('goPagezFavorites') || '[]');
    const isFav = favorites.includes(ad.id);
    const heartIcon = isFav ? '<i class="fa-solid fa-heart text-danger"></i>' : '<i class="fa-regular fa-heart"></i>';

    const viewsCount = Number(ad.views || 0);
    const adNumBadge = ad.adNumber ? `<span class="badge bg-dark bg-opacity-75 text-white position-absolute bottom-0 start-0 m-2" style="font-size:10px; z-index:2; letter-spacing:0.5px;">${escapeHtml(ad.adNumber)}</span>` : '';

    return `
        <div class="col-md-6 col-lg-3 user-posted-ad" data-aos="fade-up">
            <div class="card h-100 border-0 shadow-sm listing-card bg-body">
                <div class="listing-img-wrapper">
                    ${isFeaturedBadge}
                    ${adNumBadge}
                    <button class="like-btn" data-id="${ad.id}" onclick="toggleAdFavorite(event, '${ad.id}')" title="Save Ad">${heartIcon}</button>
                    <a href="${detailLink}">
                        <img src="${ad.image}" alt="${ad.title}" style="width: 100%; height: 100%; object-fit: cover;" onerror="this.onerror=null; this.src='https://images.unsplash.com/photo-1550009158-9ebf69173e03?auto=format&fit=crop&w=600&q=80';">
                    </a>
                </div>
                <div class="card-body p-3 d-flex flex-column justify-content-between">
                    <div>
                        <div class="text-muted small mb-1"><i class="fa-solid fa-tag me-1"></i> ${ad.category}${subCatDisplay}</div>
                        <h5 class="card-title h6 fw-bold mb-2">
                            <a href="${detailLink}" class="text-decoration-none text-body">${ad.title}</a>
                        </h5>
                        <div class="d-flex align-items-center gap-1 mb-2">
                            ${condBadge}
                            <h6 class="text-primary fw-bold mb-0">${ad.price}</h6>
                        </div>
                    </div>
                    <div class="d-flex justify-content-between align-items-center text-muted small border-top pt-2 mt-2 gap-1">
                        <span class="text-truncate"><i class="fa-solid fa-location-dot me-1"></i> ${ad.location}</span>
                        <span class="d-flex align-items-center gap-2 flex-shrink-0">
                            <span title="Total Views"><i class="fa-regular fa-eye me-1"></i>${viewsCount}</span>
                            <span class="badge bg-success bg-opacity-10 text-success">${ad.postedTime || 'Recently'}</span>
                        </span>
                    </div>
                </div>
            </div>
        </div>
    `;
}

// HTML Generator for All Ads Page Card
function createBrowseCardHtml(ad) {
    const detailLink = (ad.categoryKey === 'property' ? 'property-ad-details.html' : 'ad-details.html') + `?id=${encodeURIComponent(ad.id)}`;
    const isFeaturedBadge = ad.package === 'featured' ? '<span class="badge bg-warning text-dark position-absolute top-0 start-0 m-2 fw-bold" style="z-index:2;">Featured ⭐</span>' : '';
    const subCatBadge = ad.subcategory ? `<span class="badge bg-secondary-subtle text-secondary mb-2 ms-1">${ad.subcategory}</span>` : '';
    const condBadge = ad.condition ? `<span class="badge bg-info-subtle text-info mb-2 me-1">${ad.condition}</span>` : '';

    const favorites = JSON.parse(localStorage.getItem('goPagezFavorites') || '[]');
    const isFav = favorites.includes(ad.id);
    const heartIcon = isFav ? '<i class="fa-solid fa-heart text-danger"></i>' : '<i class="fa-regular fa-heart"></i>';

    const viewsCount = Number(ad.views || 0);
    const adNumPill = ad.adNumber ? `<span class="badge bg-dark text-white me-1" style="font-size:10px;">${escapeHtml(ad.adNumber)}</span>` : '';

    return `
        <div class="col ad-item user-posted-ad">
            <div class="card h-100 border-0 shadow-sm hover-lift position-relative ad-card">
                ${isFeaturedBadge}
                <button class="like-btn position-absolute top-0 end-0 m-2 rounded-circle border-0 d-flex align-items-center justify-content-center shadow-sm" data-id="${ad.id}" onclick="toggleAdFavorite(event, '${ad.id}')" title="Save Ad" style="width:34px; height:34px; background:rgba(255,255,255,0.9); z-index:5;">${heartIcon}</button>
                <div class="ad-img-col bg-secondary bg-opacity-10 d-flex align-items-center justify-content-center overflow-hidden" style="min-height: 180px;">
                    <a href="${detailLink}" style="width: 100%; height: 100%; display: block;">
                        <img src="${ad.image}" alt="${ad.title}" style="width: 100%; height: 100%; object-fit: cover;" onerror="this.onerror=null; this.src='https://images.unsplash.com/photo-1550009158-9ebf69173e03?auto=format&fit=crop&w=600&q=80';">
                    </a>
                </div>
                <div class="card-body d-flex flex-column justify-content-between">
                    <div>
                        <div class="mb-1">
                            ${adNumPill}
                            <span class="badge bg-light text-primary border">${ad.category}</span>
                            ${subCatBadge}
                            ${condBadge}
                        </div>
                        <h5 class="card-title fw-bold text-truncate mb-1"><a href="${detailLink}" class="text-decoration-none text-dark">${ad.title}</a></h5>
                        <h6 class="text-primary fw-bold mb-2">${ad.price}</h6>
                        <p class="card-text text-muted small mb-2"><i class="fa-solid fa-location-dot me-1"></i> ${ad.location}</p>
                    </div>
                    <div class="pt-2 border-top d-flex justify-content-between align-items-center text-muted small">
                        <span><i class="fa-regular fa-clock me-1"></i> ${ad.postedTime || 'Recently'}</span>
                        <span class="d-flex align-items-center gap-2">
                            <span title="Total Views"><i class="fa-regular fa-eye me-1"></i>${viewsCount}</span>
                            <span class="badge bg-primary bg-opacity-10 text-primary fw-bold">Verified</span>
                        </span>
                    </div>
                </div>
            </div>
        </div>
    `;
}

// Function to populate dynamic details on ad-details.html and property-ad-details.html
function loadAdDetails() {
    const params = new URLSearchParams(window.location.search);
    const adId = params.get('id');

    const publishedAds = JSON.parse(localStorage.getItem('publishedAds') || '[]');
    const db = JSON.parse(localStorage.getItem('classifiedDB') || '{}');
    const allAds = [...publishedAds, ...(db.ads || [])];

    let ad = null;
    if (adId) {
        ad = allAds.find(a => String(a.id) === String(adId));
    }
    if (!ad && publishedAds.length > 0) {
        ad = publishedAds[0];
    }

    if (!ad) return;

    // Page title & breadcrumb
    document.title = `${ad.title} - go PAGEZ`;

    const breadcrumbTitle = document.getElementById('adBreadcrumbTitle');
    if (breadcrumbTitle) breadcrumbTitle.textContent = ad.title;

    // Header & Titles
    const titleEls = document.querySelectorAll('.ad-title-display');
    titleEls.forEach(el => el.textContent = ad.title);

    // Condition badge
    if (ad.condition) {
        titleEls.forEach(el => {
            if (!el.parentElement.querySelector('.ad-condition-badge')) {
                const badge = document.createElement('span');
                badge.className = 'badge bg-primary-subtle text-primary border border-primary-subtle me-2 px-2 py-1 ad-condition-badge align-middle';
                badge.style.fontSize = '12px';
                badge.innerHTML = `<i class="fa-solid fa-circle-check me-1"></i>${ad.condition}`;
                el.insertAdjacentElement('beforebegin', badge);
            }
        });
    }

    // Price & Negotiable tag
    const isNegotiable = ad.negotiable || (ad.price && String(ad.price).toLowerCase().includes('negotiable'));
    const priceEls = document.querySelectorAll('.ad-price-display');
    priceEls.forEach(el => {
        const cleanPrice = String(ad.price || 'Rs. 0').replace(/\(Negotiable\)/gi, '').trim();
        el.innerHTML = `${cleanPrice} ${isNegotiable ? '<span class="badge bg-light text-muted border fw-normal fs-6 ms-2 align-middle">Negotiable</span>' : ''}`;
    });

    const locationEls = document.querySelectorAll('.ad-location-display');
    locationEls.forEach(el => el.innerHTML = `<i class="fa-solid fa-location-dot me-1"></i> ${ad.location}`);

    const timeEls = document.querySelectorAll('.ad-time-display');
    timeEls.forEach(el => el.innerHTML = `<i class="fa-solid fa-clock me-1"></i> Posted ${ad.postedTime || 'recently'}`);

    const idEls = document.querySelectorAll('#adIdDisplay');
    const adLabel = ad.adNumber ? `Ad No: <strong>${escapeHtml(ad.adNumber)}</strong> <span class="text-muted">(#${escapeHtml(ad.id)})</span>` : `Ad ID: #${escapeHtml(ad.id)}`;
    idEls.forEach(el => el.innerHTML = `<i class="fa-solid fa-hashtag me-1 text-primary"></i> ${adLabel}`);

    // Track & Display Views
    trackAdView(ad);

    // Images Gallery (Supports up to 10 images)
    const images = (ad.images && ad.images.length > 0) ? ad.images : [ad.image || 'https://images.unsplash.com/photo-1550009158-9ebf69173e03?auto=format&fit=crop&w=600&q=80'];

    const carouselInner = document.getElementById('adCarouselInner');
    const thumbnailsContainer = document.getElementById('adGalleryThumbnails');

    if (carouselInner) {
        carouselInner.innerHTML = '';
        images.slice(0, 10).forEach((imgUrl, idx) => {
            const itemDiv = document.createElement('div');
            itemDiv.className = `carousel-item h-100 ${idx === 0 ? 'active' : ''}`;
            itemDiv.innerHTML = `
                <img src="${imgUrl}" class="d-block w-100 h-100" style="object-fit: contain; background: #0f172a;" alt="Photo ${idx + 1}" onerror="this.onerror=null; this.src='https://images.unsplash.com/photo-1550009158-9ebf69173e03?auto=format&fit=crop&w=600&q=80'">
            `;
            carouselInner.appendChild(itemDiv);
        });
    }

    if (thumbnailsContainer) {
        thumbnailsContainer.innerHTML = '';
        images.slice(0, 10).forEach((imgUrl, idx) => {
            const thumbDiv = document.createElement('div');
            thumbDiv.className = `border rounded flex-shrink-0 overflow-hidden shadow-sm thumb-item ${idx === 0 ? 'border-primary border-3' : 'opacity-75'}`;
            thumbDiv.style.width = '80px';
            thumbDiv.style.height = '60px';
            thumbDiv.style.cursor = 'pointer';
            thumbDiv.style.transition = 'all 0.2s';
            thumbDiv.onclick = function() {
                const carouselEl = document.getElementById('adImageGallery');
                if (carouselEl && window.bootstrap) {
                    const bsCarousel = bootstrap.Carousel.getOrCreateInstance(carouselEl);
                    bsCarousel.to(idx);
                }
                updateActiveThumb(idx);
            };
            thumbDiv.innerHTML = `<img src="${imgUrl}" style="width:100%; height:100%; object-fit:cover;" onerror="this.onerror=null; this.src='https://images.unsplash.com/photo-1550009158-9ebf69173e03?auto=format&fit=crop&w=600&q=80'">`;
            thumbnailsContainer.appendChild(thumbDiv);
        });

        const carouselEl = document.getElementById('adImageGallery');
        if (carouselEl) {
            carouselEl.addEventListener('slide.bs.carousel', function(e) {
                updateActiveThumb(e.to);
            });
        }
    }

    function updateActiveThumb(activeIndex) {
        const thumbs = document.querySelectorAll('#adGalleryThumbnails .thumb-item');
        thumbs.forEach((t, i) => {
            if (i === activeIndex) {
                t.classList.add('border-primary', 'border-3');
                t.classList.remove('opacity-75');
            } else {
                t.classList.remove('border-primary', 'border-3');
                t.classList.add('opacity-75');
            }
        });
    }

    // Description
    const descriptionEl = document.getElementById('adDescriptionDisplay');
    if (descriptionEl) {
        descriptionEl.innerHTML = ad.description ? ad.description.replace(/\n/g, '<br>') : 'No description provided for this listing.';
    }

    // Seller Info
    const sellerName = ad.sellerName || 'Kasun Perera';
    const sellerPhone = ad.sellerPhone || ad.contact || '077 123 4567';
    const sellerEmail = ad.sellerEmail || 'seller@example.com';
    const sellerWhatsapp = ad.sellerWhatsapp || sellerPhone;

    const sellerNameEls = document.querySelectorAll('.seller-name-display');
    sellerNameEls.forEach(el => el.textContent = sellerName);

    const sellerAvatarEls = document.querySelectorAll('.seller-avatar-display');
    sellerAvatarEls.forEach(el => el.textContent = (sellerName[0] || 'S').toUpperCase());

    const phoneBtn = document.getElementById('showPhoneBtn');
    if (phoneBtn) {
        if (ad.hidePhone) {
            phoneBtn.innerHTML = `<i class="fa-solid fa-eye-slash me-2"></i> Number Hidden`;
            phoneBtn.disabled = true;
        } else {
            phoneBtn.innerHTML = `<i class="fa-solid fa-phone me-2"></i> Show Phone Number`;
            phoneBtn.onclick = function() {
                this.innerHTML = `<i class="fa-solid fa-phone me-2"></i> ${sellerPhone}`;
            };
        }
    }

    const chatBtn = document.getElementById('chatSellerBtn');
    if (chatBtn) {
        const cleanWa = sellerWhatsapp.replace(/[^0-9]/g, '');
        if (cleanWa) {
            chatBtn.href = `https://wa.me/${cleanWa}?text=Hi%20${encodeURIComponent(sellerName)},%20I%20am%20interested%20in%20your%20ad:%20${encodeURIComponent(ad.title)}`;
            chatBtn.target = '_blank';
        } else {
            chatBtn.href = `mailto:${sellerEmail}?subject=Inquiry%20about%20${encodeURIComponent(ad.title)}`;
        }
    }

    // Wire up Report Ad Link
    const reportLinks = document.querySelectorAll('a');
    reportLinks.forEach(link => {
        if (link.textContent && (link.textContent.includes('Report this ad') || link.textContent.includes('Report this property'))) {
            link.onclick = function(e) {
                reportAd(e, ad.id, ad.title);
            };
        }
    });

    // Render Similar Listings
    renderSimilarListings(ad, allAds);
}

// Render dynamic Similar Listings at bottom of details page
function renderSimilarListings(currentAd, allAds) {
    const existing = document.getElementById('similarListingsSection');
    if (existing) existing.remove();

    let similar = allAds.filter(a => String(a.id) !== String(currentAd.id) && a.category === currentAd.category);
    if (similar.length < 4) {
        const others = allAds.filter(a => String(a.id) !== String(currentAd.id) && !similar.some(s => String(s.id) === String(a.id)));
        similar = [...similar, ...others];
    }
    similar = similar.slice(0, 4);
    if (similar.length === 0) return;

    const cardsHtml = similar.map(item => createListingCardHtml(item)).join('');

    const containerEl = document.querySelector('section.container');
    if (!containerEl) return;

    const sectionDiv = document.createElement('div');
    sectionDiv.id = 'similarListingsSection';
    sectionDiv.className = 'mt-5 pt-4 border-top';
    sectionDiv.innerHTML = `
        <div class="d-flex justify-content-between align-items-center mb-4">
            <div>
                <h4 class="fw-bold mb-1"><i class="fa-solid fa-layer-group text-primary me-2"></i>Similar Listings</h4>
                <p class="text-muted small mb-0">More items you might be interested in from ${currentAd.category || 'marketplace'}</p>
            </div>
            <a href="all-ads.html?cat=${encodeURIComponent(currentAd.category || '')}" class="btn btn-outline-primary btn-sm fw-bold rounded-pill px-3">
                View All <i class="fa-solid fa-arrow-right ms-1"></i>
            </a>
        </div>
        <div class="row row-cols-1 row-cols-sm-2 row-cols-lg-4 g-3">
            ${cardsHtml}
        </div>
    `;
    containerEl.appendChild(sectionDiv);
}

// Track view count once per page load for ad details
async function trackAdView(ad) {
    if (!ad || !ad.id) return;
    if (!window._trackedViewAdIds) window._trackedViewAdIds = new Set();

    let viewCount = Number(ad.views || 0);
    const shouldIncrement = !window._trackedViewAdIds.has(String(ad.id));
    if (shouldIncrement) {
        window._trackedViewAdIds.add(String(ad.id));
        viewCount = viewCount + 1;
        ad.views = viewCount;

        // Update localStorage copies
        try {
            const db = JSON.parse(localStorage.getItem('classifiedDB') || '{}');
            if (Array.isArray(db.ads)) {
                const idx = db.ads.findIndex(a => String(a.id) === String(ad.id));
                if (idx >= 0) db.ads[idx].views = viewCount;
                localStorage.setItem('classifiedDB', JSON.stringify(db));
            notifyLiveSync();
            }
            const pub = JSON.parse(localStorage.getItem('publishedAds') || '[]');
            const pIdx = pub.findIndex(a => String(a.id) === String(ad.id));
            if (pIdx >= 0) {
                pub[pIdx].views = viewCount;
                localStorage.setItem('publishedAds', JSON.stringify(pub));
            }
        } catch (e) {}

        // Persist view increment to server database
        if (window.location.protocol !== 'file:') {
            try {
                const res = await fetch(`/api/ads/${encodeURIComponent(ad.id)}/view`, { method: 'POST' });
                if (res.ok) {
                    const data = await res.json();
                    if (data && typeof data.views === 'number') {
                        viewCount = data.views;
                    }
                }
            } catch (e) {}
        }
    }

    document.querySelectorAll('#adViewsDisplay, .ad-views-display').forEach(el => {
        el.innerHTML = `<i class="fa-regular fa-eye me-1 text-primary"></i> ${viewCount} ${viewCount === 1 ? 'View' : 'Views'}`;
    });

    // Inject views pill if page has #adIdDisplay without dedicated #adViewsDisplay
    const idEl = document.getElementById('adIdDisplay');
    if (idEl && !document.getElementById('adViewsDisplay')) {
        const span = document.createElement('span');
        span.id = 'adViewsDisplay';
        span.className = 'ms-3 text-muted';
        span.innerHTML = `<i class="fa-regular fa-eye me-1 text-primary"></i> ${viewCount} ${viewCount === 1 ? 'View' : 'Views'}`;
        idEl.insertAdjacentElement('afterend', span);
    }
}

// Function to handle reporting an ad with Modal + Server DB persistence
function reportAd(e, adId, title) {
    if (e) e.preventDefault();

    let modalEl = document.getElementById('reportAdModal');
    if (!modalEl) {
        modalEl = document.createElement('div');
        modalEl.id = 'reportAdModal';
        modalEl.className = 'modal fade';
        modalEl.tabIndex = -1;
        modalEl.innerHTML = `
            <div class="modal-dialog modal-dialog-centered">
                <div class="modal-content border-0 shadow-lg rounded-4">
                    <div class="modal-header border-0 pb-0">
                        <h5 class="modal-title fw-bold text-danger"><i class="fa-solid fa-flag me-2"></i>Report This Ad</h5>
                        <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button>
                    </div>
                    <form id="reportAdForm">
                        <div class="modal-body">
                            <p class="small text-muted mb-3">Reporting: <strong id="reportTargetTitle"></strong></p>
                            <div class="mb-3">
                                <label class="form-label small fw-semibold">Reason <span class="text-danger">*</span></label>
                                <select id="reportReasonSelect" class="form-select" required>
                                    <option value="Spam or scam">Spam or scam</option>
                                    <option value="Fake or misleading price">Fake or misleading price</option>
                                    <option value="Duplicate ad">Duplicate ad</option>
                                    <option value="Wrong category">Wrong category</option>
                                    <option value="Item already sold">Item already sold</option>
                                    <option value="Inappropriate content">Inappropriate content</option>
                                </select>
                            </div>
                            <div class="mb-0">
                                <label class="form-label small fw-semibold">Additional Details <small class="text-muted">(Optional)</small></label>
                                <textarea id="reportDetailsInput" class="form-control" rows="3" placeholder="Tell our admin team what is wrong with this ad..."></textarea>
                            </div>
                        </div>
                        <div class="modal-footer border-0">
                            <button type="button" class="btn btn-light rounded-pill px-4" data-bs-dismiss="modal">Cancel</button>
                            <button type="submit" class="btn btn-danger fw-bold rounded-pill px-4">Submit Report</button>
                        </div>
                    </form>
                </div>
            </div>
        `;
        document.body.appendChild(modalEl);
    }

    document.getElementById('reportTargetTitle').textContent = `#${adId} — ${title || 'Listing'}`;
    document.getElementById('reportDetailsInput').value = '';

    const modal = bootstrap.Modal.getOrCreateInstance(modalEl);
    const form = document.getElementById('reportAdForm');
    form.onsubmit = async (ev) => {
        ev.preventDefault();
        const reason = document.getElementById('reportReasonSelect').value;
        const details = document.getElementById('reportDetailsInput').value.trim();
        let currentUser = null;
        try { currentUser = JSON.parse(localStorage.getItem('currentUser') || 'null'); } catch (err) {}

        const repPayload = {
            id: Date.now(),
            adId: String(adId),
            adTitle: title || 'Listing',
            reason: reason,
            details: details,
            reporterName: currentUser ? (currentUser.name || currentUser.username) : 'Guest Visitor',
            status: 'Pending',
            date: new Date().toLocaleString()
        };

        if (window.location.protocol !== 'file:') {
            try {
                await fetch('/api/reports', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(repPayload)
                });
            } catch (err) {}
        }

        const db = JSON.parse(localStorage.getItem('classifiedDB') || '{}');
        if (!db.reports) db.reports = [];
        db.reports.unshift(repPayload);
        localStorage.setItem('classifiedDB', JSON.stringify(db));
        notifyLiveSync();

        modal.hide();
        showFloatingToast(`Thank you! Listing #${adId} has been reported to the Admin team.`, 'info');
    };
    modal.show();
}

// Global User Session & Navbar Auth Synchronization
function initNavbarAuth() {
    if (document.querySelector('.user-nav-dropdown') || document.querySelector('.auth-nav-link')) return;

    const userJson = localStorage.getItem('currentUser');
    let user = null;
    if (userJson) {
        try { user = JSON.parse(userJson); } catch (e) {}
    }

    const postAdBtn = document.querySelector('a[href="post-ad.html"]');
    if (!postAdBtn) return;

    const parentUl = postAdBtn.closest('ul.navbar-nav');

    if (user && user.name) {
        const userInitial = user.name.charAt(0).toUpperCase();
        const roleBadge = user.role === 'Advertiser' ? 'bg-primary' : 'bg-success';
        const avatarHtml = user.avatar
            ? `<img src="${escapeHtml(user.avatar)}" alt="${escapeHtml(user.name)}" class="rounded-circle object-fit-cover" style="width:24px;height:24px;">`
            : `<span class="user-avatar-badge">${userInitial}</span>`;

        const userDropdownHtml = `
            <div class="dropdown user-nav-dropdown d-inline-block me-2">
                <button class="btn btn-outline-secondary btn-sm dropdown-toggle d-flex align-items-center gap-2 rounded-pill px-3 py-1 shadow-sm" type="button" data-bs-toggle="dropdown" aria-expanded="false">
                    ${avatarHtml}
                    <span class="fw-bold text-body small text-truncate" style="max-width:110px;">${user.name}</span>
                </button>
                <ul class="dropdown-menu dropdown-menu-end shadow border-0 rounded-3 mt-2 py-2">
                    <li class="px-3 py-2 border-bottom mb-1">
                        <div class="fw-bold small text-body text-truncate">${user.name}</div>
                        <div class="small text-muted" style="font-size:11px;">@${user.username || 'member'} ${user.email ? '&bull; ' + user.email : ''}</div>
                        <span class="badge ${roleBadge} mt-1" style="font-size:10px;">${user.role || 'Member'}</span>
                    </li>
                    <li><a class="dropdown-item py-2 fw-semibold" href="customer-dashboard.html"><i class="fa-solid fa-sliders text-primary me-2"></i> Customer Portal &amp; My Ads</a></li>
                    <li><a class="dropdown-item py-2" href="post-ad.html"><i class="fa-solid fa-plus text-success me-2"></i> Post Free Ad</a></li>
                    <li><a class="dropdown-item py-2" href="all-ads.html"><i class="fa-solid fa-magnifying-glass text-muted me-2"></i> Browse Classifieds</a></li>
                    <li><hr class="dropdown-divider my-1"></li>
                    <li><a class="dropdown-item py-2 text-danger" href="#" onclick="globalLogout(event)"><i class="fa-solid fa-right-from-bracket me-2"></i> Logout</a></li>
                </ul>
            </div>
        `;

        if (parentUl) {
            const li = document.createElement('li');
            li.className = 'nav-item me-2 d-flex align-items-center user-nav-item';
            li.innerHTML = userDropdownHtml;
            const postAdLi = postAdBtn.closest('li') || postAdBtn;
            parentUl.insertBefore(li, postAdLi);
        } else {
            postAdBtn.insertAdjacentHTML('beforebegin', userDropdownHtml);
        }
    } else {
        // Logged out: clean Login button
        const loginBtnHtml = `
            <a href="login.html" class="btn btn-outline-primary btn-sm fw-bold px-3 auth-nav-link me-2" style="border-radius:50px;">
                <i class="fa-solid fa-arrow-right-to-bracket me-1"></i> Login
            </a>
        `;
        if (parentUl) {
            const li = document.createElement('li');
            li.className = 'nav-item me-2 d-flex align-items-center auth-nav-item';
            li.innerHTML = loginBtnHtml;
            const postAdLi = postAdBtn.closest('li') || postAdBtn;
            parentUl.insertBefore(li, postAdLi);
        } else {
            postAdBtn.insertAdjacentHTML('beforebegin', loginBtnHtml);
        }
    }
}

function globalLogout(e) {
    if (e) e.preventDefault();
    localStorage.removeItem('currentUser');
    localStorage.removeItem('adminLogin');
    window.location.reload();
}

// ======================================================
// GLOBAL FRONTEND WEBSITE CUSTOMIZATION LOADER (ENTERPRISE)
// ======================================================
function applySiteCustomizations() {
    const savedConfig = localStorage.getItem('siteCustomConfig');
    if (!savedConfig) return;

    let cfg;
    try {
        cfg = JSON.parse(savedConfig);
    } catch (e) {
        return;
    }

    if (!cfg) return;

    // 1. Maintenance Mode Check
    if (cfg.maintenanceMode) {
        const isCurrentAdmin = localStorage.getItem('adminLogin');
        const isExcludedPath = window.location.pathname.includes('admin.html') || window.location.pathname.includes('login.html');
        const urlParams = new URLSearchParams(window.location.search);
        const hasSecretBypass = cfg.maintSecret && urlParams.get('bypass') === cfg.maintSecret;

        if (!isCurrentAdmin && !isExcludedPath && !hasSecretBypass) {
            if (!document.getElementById('maintModeOverlay')) {
                const maintDiv = document.createElement('div');
                maintDiv.id = 'maintModeOverlay';
                maintDiv.style.cssText = `position: fixed; inset: 0; z-index: 999999; background: #0f172a; color: #ffffff; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; padding: 24px; font-family: 'Plus Jakarta Sans', sans-serif;`;
                maintDiv.innerHTML = `
                    <div style="max-width: 540px; background: rgba(30, 41, 59, 0.7); border: 1px solid rgba(255,255,255,0.1); border-radius: 20px; padding: 40px 30px; box-shadow: 0 25px 50px rgba(0,0,0,0.5); backdrop-filter: blur(16px);">
                        <img src="${cfg.logoUrl || 'images/logo.png'}" alt="Logo" style="height: 48px; object-fit: contain; margin-bottom: 24px;">
                        <div style="display:inline-block; padding:6px 16px; border-radius:20px; background:rgba(239,68,68,0.2); color:#f87171; font-weight:700; font-size:12px; text-transform:uppercase; letter-spacing:1px; margin-bottom:16px;">
                            <i class="fa-solid fa-wrench me-1"></i> System Maintenance
                        </div>
                        <h2 style="font-size: 26px; font-weight: 800; margin-bottom: 12px; color: #ffffff;">${cfg.maintTitle || 'We will be back shortly!'}</h2>
                        <p style="font-size: 14px; color: #94a3b8; line-height: 1.6; margin-bottom: 24px;">${cfg.maintNotice || 'Our marketplace is currently undergoing a scheduled performance upgrade. All services will be restored momentarily.'}</p>
                        <div style="display:flex; gap:12px; justify-content:center; flex-wrap:wrap;">
                            ${cfg.contactPhone ? `<a href="tel:${cfg.contactPhone}" class="btn btn-sm btn-primary" style="background:${cfg.primaryColor || '#FA7B17'}; border:none; font-size:12px; border-radius:8px;"><i class="fa-solid fa-phone me-1"></i> Emergency Hotline</a>` : ''}
                        </div>
                    </div>
                `;
                document.body.appendChild(maintDiv);
            }
            return;
        }
    }

    // 2. Apply Brand Colors & Theme Variables
    if (cfg.primaryColor) {
        document.documentElement.style.setProperty('--brand', cfg.primaryColor);
        document.documentElement.style.setProperty('--primary', cfg.primaryColor);
        document.documentElement.style.setProperty('--bs-primary', cfg.primaryColor);
        let dynColorStyle = document.getElementById('dynamicThemeColorStyle');
        if (!dynColorStyle) {
            dynColorStyle = document.createElement('style');
            dynColorStyle.id = 'dynamicThemeColorStyle';
            document.head.appendChild(dynColorStyle);
        }
        dynColorStyle.textContent = `
            .btn-primary { background-color: ${cfg.primaryColor} !important; border-color: ${cfg.primaryColor} !important; }
            .btn-outline-primary { color: ${cfg.primaryColor} !important; border-color: ${cfg.primaryColor} !important; }
            .btn-outline-primary:hover { background-color: ${cfg.primaryColor} !important; color: #fff !important; }
            .text-primary { color: ${cfg.primaryColor} !important; }
            .section-eyebrow, .price-tag { color: ${cfg.primaryColor} !important; }
        `;
    }
    if (cfg.accentColor) {
        document.documentElement.style.setProperty('--accent', cfg.accentColor);
        document.documentElement.style.setProperty('--brand-blue', cfg.accentColor);
    }
    if (cfg.pageBgColor) {
        document.body.style.backgroundColor = cfg.pageBgColor;
    }
    if (cfg.navBgColor) {
        const navEl = document.querySelector('nav.navbar');
        if (navEl) navEl.style.setProperty('background-color', cfg.navBgColor, 'important');
    }
    if (cfg.footerBgColor) {
        const footerEl = document.querySelector('footer');
        if (footerEl) footerEl.style.setProperty('background-color', cfg.footerBgColor, 'important');
    }

    // 3. Apply Typography Font
    if (cfg.fontFamily) {
        document.body.style.fontFamily = cfg.fontFamily;
    }

    // 4. Apply UI Border Radius & Shadows
    if (cfg.borderRadius) {
        document.documentElement.style.setProperty('--card-radius', cfg.borderRadius + 'px');
        const cards = document.querySelectorAll('.ad-card, .category-card, .card, .btn');
        cards.forEach(c => {
            if (!c.classList.contains('btn-circle')) {
                c.style.borderRadius = cfg.borderRadius + 'px';
            }
        });
    }

    // 5. Apply Custom CSS injection
    if (cfg.customCss && !document.getElementById('injected-site-custom-css')) {
        const styleEl = document.createElement('style');
        styleEl.id = 'injected-site-custom-css';
        styleEl.textContent = cfg.customCss;
        document.head.appendChild(styleEl);
    }

    // 6. Apply Custom Header Scripts (<head>)
    if (cfg.customScripts && !document.getElementById('injected-custom-head-scripts')) {
        const container = document.createElement('div');
        container.id = 'injected-custom-head-scripts';
        container.innerHTML = cfg.customScripts;
        document.head.appendChild(container);
    }

    // 7. Apply Logo & Sizing
    if (cfg.logoUrl) {
        const logoImgs = document.querySelectorAll('.navbar-brand img, img[src*="logo.png"]');
        logoImgs.forEach(img => {
            if (cfg.logoUrl !== 'images/logo.png') {
                img.src = cfg.logoUrl;
            }
            if (cfg.logoHeight) {
                img.style.height = cfg.logoHeight + 'px';
            }
        });
    }

    // 8. Apply Hero Section Background Media, Overlay & Text Content (Homepage)
    const heroSection = document.getElementById('heroSection') || document.querySelector('.hero-section');
    if (heroSection) {
        let heroVideo = document.getElementById('heroBgVideo');
        let heroOverlay = document.getElementById('heroBgOverlay');

        // Dynamically create video tag if not present
        if (!heroVideo) {
            heroVideo = document.createElement('video');
            heroVideo.id = 'heroBgVideo';
            heroVideo.autoplay = true;
            heroVideo.muted = true;
            heroVideo.loop = true;
            heroVideo.playsInline = true;
            heroVideo.style.cssText = 'position:absolute; inset:0; width:100%; height:100%; object-fit:cover; z-index:0; pointer-events:none; display:none;';
            heroSection.prepend(heroVideo);
        }

        // Dynamically create overlay if not present
        if (!heroOverlay) {
            heroOverlay = document.createElement('div');
            heroOverlay.id = 'heroBgOverlay';
            heroOverlay.style.cssText = 'position:absolute; inset:0; z-index:1; pointer-events:none; display:none;';
            if (heroVideo.nextSibling) {
                heroSection.insertBefore(heroOverlay, heroVideo.nextSibling);
            } else {
                heroSection.appendChild(heroOverlay);
            }
        }

        const heroBgType = cfg.heroBgType || 'gradient';
        const overlayOpacity = (cfg.heroBgOverlayOpacity !== undefined ? cfg.heroBgOverlayOpacity : 65) / 100;
        const overlayColor = cfg.heroBgOverlayColor || '#0b1120';

        // Apply Sizing, Height & Spacing
        if (cfg.heroHeightPreset === 'fullscreen') {
            heroSection.style.minHeight = '100vh';
            heroSection.style.display = 'flex';
            heroSection.style.alignItems = 'center';
            heroSection.style.justifyContent = 'center';
        } else if (cfg.heroHeight) {
            heroSection.style.minHeight = cfg.heroHeight + 'px';
        }
        if (cfg.heroPaddingTop) heroSection.style.paddingTop = cfg.heroPaddingTop + 'px';
        if (cfg.heroPaddingBottom) heroSection.style.paddingBottom = cfg.heroPaddingBottom + 'px';

        // Apply Overlay
        heroOverlay.style.backgroundColor = overlayColor;
        heroOverlay.style.opacity = overlayOpacity;

        const mediaFit = cfg.heroMediaFit || 'cover';
        const mediaPosition = cfg.heroMediaPosition || 'center center';

        if (heroBgType === 'video' && cfg.heroBgVideo) {
            if (cfg.heroBgVideo.startsWith('idb://')) {
                const key = cfg.heroBgVideo.replace('idb://', '');
                getMediaItem(key).then(blob => {
                    if (blob) {
                        const url = (typeof blob === 'string') ? blob : URL.createObjectURL(blob);
                        heroVideo.src = url;
                        heroVideo.style.objectFit = mediaFit;
                        heroVideo.style.objectPosition = mediaPosition;
                        heroVideo.autoplay = cfg.heroBgVideoAutoplay !== false;
                        heroVideo.muted = cfg.heroBgVideoMuted !== false;
                        heroVideo.loop = true;
                        heroVideo.style.display = 'block';
                        heroVideo.load();
                        heroVideo.play().catch(() => {});
                    }
                });
            } else {
                heroVideo.src = cfg.heroBgVideo;
                heroVideo.style.objectFit = mediaFit;
                heroVideo.style.objectPosition = mediaPosition;
                heroVideo.autoplay = cfg.heroBgVideoAutoplay !== false;
                heroVideo.muted = cfg.heroBgVideoMuted !== false;
                heroVideo.loop = true;
                heroVideo.style.display = 'block';
                heroVideo.load();
                heroVideo.play().catch(() => {});
            }
            heroOverlay.style.display = 'block';
            heroSection.style.backgroundImage = 'none';
            heroSection.style.backgroundColor = '#000';
        } else if (heroBgType === 'image' && cfg.heroBgImage) {
            heroVideo.style.display = 'none';
            heroVideo.pause();
            heroOverlay.style.display = 'block';
            if (cfg.heroBgImage.startsWith('idb://')) {
                const key = cfg.heroBgImage.replace('idb://', '');
                getMediaItem(key).then(blob => {
                    if (blob) {
                        const url = (typeof blob === 'string') ? blob : URL.createObjectURL(blob);
                        heroSection.style.backgroundImage = `url("${url}")`;
                    }
                });
            } else {
                heroSection.style.backgroundImage = `url("${cfg.heroBgImage}")`;
            }
            heroSection.style.backgroundSize = mediaFit;
            heroSection.style.backgroundPosition = mediaPosition;
        } else if (heroBgType === 'solid') {
            heroVideo.style.display = 'none';
            heroVideo.pause();
            heroOverlay.style.display = 'none';
            heroSection.style.backgroundImage = 'none';
            heroSection.style.background = cfg.heroBgSolidColor || cfg.heroGradStart || '#0f172a';
        } else {
            heroVideo.style.display = 'none';
            heroVideo.pause();
            heroOverlay.style.display = 'none';
            heroSection.style.backgroundImage = 'none';
            const gStart = cfg.heroGradStart || '#0f172a';
            const gMid = cfg.heroGradMid || '#1e3a8a';
            const gEnd = cfg.heroGradEnd || cfg.primaryColor || '#fa7b17';
            heroSection.style.background = `linear-gradient(135deg, ${gStart} 0%, ${gMid} 50%, ${gEnd} 100%)`;
        }

        // Hero Badge
        const badgeTextEl = document.getElementById('heroBadgeText');
        if (badgeTextEl && cfg.heroBadgeText) {
            badgeTextEl.textContent = cfg.heroBadgeText;
        } else if (cfg.heroBadgeText) {
            const heroBadge = document.querySelector('.hero-badge');
            if (heroBadge) heroBadge.innerHTML = `<span class="dot"></span> ${cfg.heroBadgeText}`;
        }

        // Hero Main Title & Highlight Word
        const mainTitleEl = document.getElementById('heroMainTitle');
        if (mainTitleEl && (cfg.heroHeadline || cfg.heroHighlight)) {
            const hLine = cfg.heroHeadline || 'Buy, Sell & Find Anything';
            const hLight = cfg.heroHighlight || 'Near You';
            const hiColor = cfg.heroHighlightColor || cfg.primaryColor || '#fb923c';
            mainTitleEl.innerHTML = `${escapeHtml(hLine)}<br><span id="heroHighlightText" style="color:${hiColor};">${escapeHtml(hLight)}</span>`;
        } else if (cfg.heroHeadline) {
            const heroTitle = document.querySelector('.hero-section h1, h1.display-5');
            if (heroTitle) heroTitle.textContent = cfg.heroHeadline;
        }

        // Hero Subtitle
        const subTitleEl = document.getElementById('heroSubtitleText') || document.querySelector('.hero-section p.lead, p.hero-subtitle');
        if (subTitleEl && cfg.heroSubtitle) {
            subTitleEl.textContent = cfg.heroSubtitle;
        }

        // Search Placeholder & Button Text
        if (cfg.searchPlaceholder) {
            const searchInputs = document.querySelectorAll('input[type="text"][placeholder*="looking for"], #heroSearchKeywordInput, #keywordSearch, #heroSearchInput');
            searchInputs.forEach(input => input.placeholder = cfg.searchPlaceholder);
        }
        if (cfg.searchLocationPlaceholder) {
            const locInput = document.getElementById('heroSearchLocationInput') || document.getElementById('heroSearchCity');
            if (locInput) locInput.placeholder = cfg.searchLocationPlaceholder;
        }
        if (cfg.searchBtnText) {
            const sBtn = document.getElementById('heroSearchSubmitBtn');
            if (sBtn) sBtn.innerHTML = `${escapeHtml(cfg.searchBtnText)} <i class="fa-solid fa-arrow-right ms-1"></i>`;
        }

        // Hero 4-Matrix Stats (Live Auto-Updating from Database)
        const db = JSON.parse(localStorage.getItem('classifiedDB') || '{}');
        const allDbAds = Array.isArray(db.ads) ? db.ads : [];
        const pubAds = JSON.parse(localStorage.getItem('publishedAds') || '[]');
        const activeAdsList = allDbAds.length ? allDbAds.filter(a => !a.status || a.status === 'Approved') : pubAds;
        const activeAdCount = activeAdsList.length;

        const sellerSet = new Set();
        (Array.isArray(db.users) ? db.users : []).forEach(u => {
            if (u && (u.role || 'Member') !== 'Admin') {
                const k = (u.username || u.email || u.id || '').trim().toLowerCase();
                if (k) sellerSet.add(k);
            }
        });
        allDbAds.forEach(a => {
            const k = (a.ownerUsername || a.sellerName || '').trim().toLowerCase();
            if (k) sellerSet.add(k);
        });
        const actualSellerCount = sellerSet.size;
        const actualCatCount = (Array.isArray(db.categories) && db.categories.length)
            ? db.categories.length
            : (typeof getSiteCategories === 'function' ? getSiteCategories().length : 9);

        const statsAuto = cfg.statsAutoUpdate !== false;
        const stat1Val = statsAuto ? activeAdCount.toLocaleString() : (cfg.stat1Num || activeAdCount.toLocaleString());
        const stat1Lbl = cfg.stat1Lbl || 'Active Listings';
        const stat2Val = statsAuto ? actualSellerCount.toLocaleString() : (cfg.stat2Num || actualSellerCount.toLocaleString());
        const stat2Lbl = cfg.stat2Lbl || 'Happy Sellers';
        const stat3Val = statsAuto ? actualCatCount.toLocaleString() : (cfg.stat3Num || String(actualCatCount));
        const stat3Lbl = cfg.stat3Lbl || 'Categories';
        const stat4Val = cfg.stat4Num || '100%';
        const stat4Lbl = cfg.stat4Lbl || 'Free to Post';

        if (document.getElementById('heroStat1Num')) document.getElementById('heroStat1Num').textContent = stat1Val;
        if (document.getElementById('heroStat1Lbl')) document.getElementById('heroStat1Lbl').textContent = stat1Lbl;
        if (document.getElementById('heroStat2Num')) document.getElementById('heroStat2Num').textContent = stat2Val;
        if (document.getElementById('heroStat2Lbl')) document.getElementById('heroStat2Lbl').textContent = stat2Lbl;
        if (document.getElementById('heroStat3Num')) document.getElementById('heroStat3Num').textContent = stat3Val;
        if (document.getElementById('heroStat3Lbl')) document.getElementById('heroStat3Lbl').textContent = stat3Lbl;
        if (document.getElementById('heroStat4Num')) document.getElementById('heroStat4Num').textContent = stat4Val;
        if (document.getElementById('heroStat4Lbl')) document.getElementById('heroStat4Lbl').textContent = stat4Lbl;

        // Fallback for stats if IDs not present
        const statsRow = document.querySelectorAll('.hero-stats > div');
        if (statsRow.length >= 4) {
            if (statsRow[0].querySelector('.hero-stat-num')) statsRow[0].querySelector('.hero-stat-num').textContent = stat1Val;
            if (statsRow[0].querySelector('.hero-stat-lbl')) statsRow[0].querySelector('.hero-stat-lbl').textContent = stat1Lbl;
            if (statsRow[1].querySelector('.hero-stat-num')) statsRow[1].querySelector('.hero-stat-num').textContent = stat2Val;
            if (statsRow[1].querySelector('.hero-stat-lbl')) statsRow[1].querySelector('.hero-stat-lbl').textContent = stat2Lbl;
            if (statsRow[2].querySelector('.hero-stat-num')) statsRow[2].querySelector('.hero-stat-num').textContent = stat3Val;
            if (statsRow[2].querySelector('.hero-stat-lbl')) statsRow[2].querySelector('.hero-stat-lbl').textContent = stat3Lbl;
            if (statsRow[3].querySelector('.hero-stat-num')) statsRow[3].querySelector('.hero-stat-num').textContent = stat4Val;
            if (statsRow[3].querySelector('.hero-stat-lbl')) statsRow[3].querySelector('.hero-stat-lbl').textContent = stat4Lbl;
        }
    }

    // Section Visibility Toggles
    if (cfg.toggleCategories === false) {
        const catSec = document.getElementById('categories');
        if (catSec) catSec.style.display = 'none';
    }
    if (cfg.toggleFeatured === false) {
        const featSec = document.getElementById('featured');
        if (featSec) featSec.style.display = 'none';
    }
    if (cfg.toggleRecent === false) {
        const latestSec = document.getElementById('latest');
        if (latestSec) latestSec.style.display = 'none';
    }

    // 9. Top Announcement Banner
    const existingBanner = document.getElementById('liveTopAnnouncementBanner');
    if (cfg.enableAnnouncement && cfg.announcementText) {
        if (!existingBanner) {
            const bannerDiv = document.createElement('div');
            bannerDiv.id = 'liveTopAnnouncementBanner';
            bannerDiv.style.cssText = `background-color: ${cfg.announceBg || '#0f172a'}; color: ${cfg.announceText || '#ffffff'}; padding: 8px 16px; font-size: 13px; font-weight: 500; text-align: center; position: relative; z-index: 1060; display: flex; justify-content: center; align-items: center; gap: 12px; flex-wrap: wrap;`;
            bannerDiv.innerHTML = `
                <span>${cfg.announcementText}</span>
                ${cfg.announcementBtnText ? `<a href="${cfg.announcementUrl || '#'}" class="btn btn-sm py-0.5 px-2.5 fw-bold" style="background-color: ${cfg.primaryColor || '#FA7B17'}; color: #ffffff; font-size: 11px; text-decoration: none; border-radius: 4px;">${cfg.announcementBtnText}</a>` : ''}
            `;
            document.body.prepend(bannerDiv);
        }
    } else if (existingBanner) {
        existingBanner.remove();
    }

    // 10. Floating WhatsApp Button
    const existingWa = document.getElementById('liveFloatingWaBtn');
    if (cfg.enableFloatingWa !== false && cfg.contactWhatsapp) {
        if (!existingWa) {
            const cleanWa = (cfg.contactWhatsapp || '').replace(/[^0-9]/g, '');
            const waLink = document.createElement('a');
            waLink.id = 'liveFloatingWaBtn';
            waLink.href = `https://wa.me/${cleanWa}?text=Hello%20${encodeURIComponent(cfg.siteName || 'go PAGEZ')},%20I%20have%20an%20inquiry`;
            waLink.target = '_blank';
            waLink.title = 'Chat on WhatsApp';
            waLink.style.cssText = `position: fixed; bottom: 24px; right: 24px; z-index: 9990; width: 54px; height: 54px; background: #25D366; color: #ffffff; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-size: 28px; box-shadow: 0 8px 24px rgba(37,211,102,0.4); text-decoration: none; transition: transform 0.2s;`;
            waLink.innerHTML = `<i class="fa-brands fa-whatsapp"></i>`;
            waLink.onmouseenter = () => waLink.style.transform = 'scale(1.1)';
            waLink.onmouseleave = () => waLink.style.transform = 'scale(1)';
            document.body.appendChild(waLink);
        }
    } else if (existingWa) {
        existingWa.remove();
    }

    // 11. Footer About, Contact & Copyright Updates
    if (cfg.footerAbout) {
        const fAbout = document.getElementById('footerAboutText');
        if (fAbout) fAbout.textContent = cfg.footerAbout;
    }
    if (cfg.footerContactHeading) {
        const fHead = document.getElementById('footerContactHeading');
        if (fHead) fHead.textContent = cfg.footerContactHeading;
    }
    if (cfg.contactPhone) {
        const fPhone = document.getElementById('footerContactPhone');
        if (fPhone) fPhone.textContent = cfg.contactPhone;
    }
    if (cfg.contactEmail) {
        const fEmail = document.getElementById('footerContactEmail');
        if (fEmail) fEmail.textContent = cfg.contactEmail;
    }
    if (cfg.contactAddress) {
        const fAddr = document.getElementById('footerContactAddress');
        if (fAddr) fAddr.textContent = cfg.contactAddress;
    }
    if (cfg.workingHours) {
        const fHours = document.getElementById('footerWorkingHours');
        if (fHours) fHours.textContent = cfg.workingHours;
    }
    if (cfg.footerCopyright) {
        const fCopy = document.getElementById('footerCopyrightText');
        if (fCopy) {
            fCopy.textContent = cfg.footerCopyright;
        } else {
            const copyEls = document.querySelectorAll('footer p, footer .small');
            copyEls.forEach(el => {
                if (el.innerHTML && (el.innerHTML.includes('©') || el.innerHTML.includes('&copy;'))) {
                    el.innerHTML = cfg.footerCopyright;
                }
            });
        }
    }

    // 12. Social Link Updates
    if (cfg.socialFb) {
        const fb = document.getElementById('socialFbLink');
        if (fb) fb.href = cfg.socialFb;
        document.querySelectorAll('a[href*="facebook.com"]').forEach(a => a.href = cfg.socialFb);
    }
    if (cfg.socialInsta) {
        const ig = document.getElementById('socialIgLink');
        if (ig) ig.href = cfg.socialInsta;
        document.querySelectorAll('a[href*="instagram.com"]').forEach(a => a.href = cfg.socialInsta);
    }
    if (cfg.socialYt) {
        const yt = document.getElementById('socialYtLink');
        if (yt) yt.href = cfg.socialYt;
        document.querySelectorAll('a[href*="youtube.com"]').forEach(a => a.href = cfg.socialYt);
    }
    if (cfg.socialTwitter) {
        const tw = document.getElementById('socialTwLink');
        if (tw) tw.href = cfg.socialTwitter;
        document.querySelectorAll('a[href*="twitter.com"], a[href*="x.com"]').forEach(a => a.href = cfg.socialTwitter);
    }

    // 13. Execute Custom JavaScript Logic safely
    if (cfg.customJs) {
        try {
            const fn = new Function(cfg.customJs);
            fn();
        } catch(e) {
            console.warn('Custom JS execution notice:', e.message);
        }
    }
}

function escapeHtml(str) {
    if (str === null || str === undefined) return '';
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
}

function renderLiveOffers() {
    const section = document.getElementById('liveOffersSection');
    if (section) section.remove();
}



