# go PAGEZ (goadz) - Enterprise Classifieds Marketplace Guide

Welcome to the development environment for **go PAGEZ (goadz)** — Sri Lanka's leading enterprise-grade online classifieds marketplace platform.

---

## 📁 Project Structure

```text
goadz/
├── index.html              # Main homepage (Hero search, categories, featured & latest ads)
├── all-ads.html            # Search & listing directory with full faceted filter engine
├── post-ad.html            # Multi-step ad publishing form with IndexedDB media storage
├── ad-details.html         # Full classified ad details with gallery & seller contact
├── property-ad-details.html# Specialized Real Estate ad layout (amenities, land size, etc.)
├── admin-panel.html        # 5,000+ line enterprise Admin Hub & Live Site Customizer
├── login.html              # Advertiser & user sign-in portal
├── register.html           # New account registration portal
├── server.ps1              # Zero-dependency local PowerShell HTTP server
├── start-dev.bat           # 1-Click Windows launcher for local dev server
├── package.json            # Node.js / Vite build configuration
├── DEVELOPMENT.md          # Complete developer reference guide
├── css/
│   ├── style.css           # Core styling, responsive typography & theme variables
│   └── responsive.css      # Custom media query overrides
├── js/
│   ├── app.js              # Core application logic, database seeding, theme manager & filters
│   └── search.js           # Search routing logic
├── images/
│   ├── logo.png            # Official go PAGEZ marketplace brand logo
│   └── logo.jpg            # Secondary logo asset
└── save/
    └── localStorage_backup.json # Pre-seeded production database snapshot (ads, users, banners)
```

---

## 🚀 Running the Website Locally

You can launch and preview the platform immediately with zero external dependencies:

### Option 1: 1-Click Launcher (Windows)
Double-click **`start-dev.bat`** inside `C:\Users\wrash\.gemini\antigravity\scratch\goadz`.  
Your browser will open automatically at:
```
http://localhost:5000
```

### Option 2: PowerShell Terminal
Run the following in PowerShell:
```powershell
cd "C:\Users\wrash\.gemini\antigravity\scratch\goadz"
powershell -ExecutionPolicy Bypass -File server.ps1
```

### Option 3: Modern Vite / npm Dev Server
If Node.js is installed:
```bash
npm install
npm run dev
```

---

## 🔐 Default Access & Credentials

| Role | Portal URL | Username / Email | Password |
| :--- | :--- | :--- | :--- |
| **System Admin** | `admin-panel.html` | `admin` | `12345` |
| **Advertiser (Business)** | `login.html` | `kasun` (`seller@gopagez.lk`) | `123456` |
| **Personal Member** | `login.html` | `johndoe` (`john@example.com`) | `123456` |

---

## ⚡ Core Features Built Into go PAGEZ

1. **Enterprise Live Customizer (`admin-panel.html`)**:
   - Customize primary brand colors (`#FA7B17`, `#1E4BB8`), logo, header styles, and typography.
   - Configure Homepage Hero: Choose between Gradient, Custom Photos, or Background Video with real-time overlay darkness control.
   - Moderation: Approve, reject, feature, or delete classified ads.
   - Banner Advertising: Upload and manage sponsored banner slots (Header Top Banner, Main Homepage Banner, Square Ads).
   - One-click JSON backup & restore of the entire database.

2. **Categorized Ad Explorer (`all-ads.html`)**:
   - Dynamic filtering by Sri Lankan districts/cities (Colombo, Kandy, Gampaha, Kurunegala, etc.).
   - Category and subcategory selection (Cars & Vehicles, Property, Electronics, Mobile Phones, Jobs, Fashion, Pets).
   - Price range slider and keyword search.

3. **Multi-Media Ad Publishing (`post-ad.html`)**:
   - Dynamic subcategory selection based on chosen category.
   - Multi-photo upload with IndexedDB unlimited media storage.
   - Instant approval or moderation queue policy toggle.

4. **Dedicated Ad Details & Seller Engagement**:
   - Auto-routes General Ads to `ad-details.html` and Real Estate listings to `property-ad-details.html`.
   - Direct click-to-call, WhatsApp chat integration, and safety guidelines for buyers.
