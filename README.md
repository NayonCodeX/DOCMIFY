# 📄 Docmify — Free PDF Tools

**Docmify** is a free, all-in-one PDF tools app by [Nayon Ahamed — NayonCodeX](https://github.com/NayonCodeX).
View, merge, split, rotate PDFs, convert images to PDF and add text stamps — all in your browser, no account needed.

> ডকমিফাই — পিডিএফ টুলস সম্পূর্ণ আপনার ব্রাউজারেই চলে। কোনো অ্যাকাউন্ট লাগে না, ফাইল কোথাও আপলোড হয় না।

## ⬇️ Download

**[⬇️ Download Docmify (ZIP)](https://github.com/NayonCodeX/DOCMIFY/archive/refs/heads/main.zip)** — one click, the whole app downloads as a ZIP file. Unzip it and double-click `index.html`.

Or on GitHub: click the green **Code** button → **Download ZIP**.

**🌐 Use it online (no download needed):** https://nayoncodex.github.io/DOCMIFY/

## ✨ Features

- **📖 View PDF** — read any PDF in the browser, page by page, with page navigation, zoom in/out, fit width and clickable page thumbnails
- **🔗 Merge PDFs** — combine two or more PDFs into one, in the order you choose (reorder with up/down buttons)
- **✂️ Split / Extract pages** — pick pages like `1,3,5-7` and save them as a new PDF
- **🔄 Rotate pages** — rotate selected pages (or all pages) by 90°, 180° or 270°
- **🖼️ Images to PDF** — turn JPG/PNG images into a PDF, one image per A4 page, in your chosen order
- **✍️ Text stamp** — write text on any page (title, note or watermark), with position, size and colour you choose
- **📂 Drag & drop** — drop PDF or image files straight onto the app, or use the file picker
- **📊 File info** — see each file's name, page count or image size, and file size
- **📥 Results & downloads** — every finished PDF appears in the results list with a download button
- **🌙 Dark / Light mode**
- **📴 Works offline** — PWA manifest + service worker, installable on phone and desktop (PDF tools need internet the first time to load the PDF libraries from CDN; the app shell itself works offline after that)
- **📱 Mobile-first, responsive** — designed for phones first, works on desktop too
- **🌐 Bangla + English** — UI text in both languages where sensible

## 🚀 How to use (download & run)

Anyone can download and use it — no build step, no install, no server:

1. **Download:** Click the green **Code** button on GitHub → **Download ZIP**, unzip it.
   Or clone it:
   ```bash
   git clone https://github.com/NayonCodeX/DOCMIFY.git
   cd DOCMIFY
   ```
2. **Open:** Double-click `index.html` — the app opens in your browser (internet needed the first time so the PDF libraries load from CDN).
3. **Install (optional):** In Chrome/Edge on Android or desktop, use the **Install** button in the app (or the browser's "Install app" menu) to add it to your home screen.
4. **Use:** Drop a PDF or image onto the app, then pick a tool:
   - **View:** tap **View** on any PDF to read it — use ‹ Prev / Next ›, zoom, or tap a thumbnail.
   - **Merge:** tick two or more PDFs, arrange the order with ↑ ↓, tap **Merge**.
   - **Split:** choose a PDF, type pages like `1,3,5-7`, tap **Extract pages to new PDF**.
   - **Rotate:** choose a PDF, type pages (or leave empty for all pages), pick an angle, tap **Rotate and download**.
   - **Images to PDF:** add JPG/PNG images, arrange the order, tap **Create PDF from images**.
   - **Text stamp:** choose a PDF, page, text, position, size and colour, tap **Add stamp and download**.
   - Every result downloads automatically and also stays in the **Results** list until you clear it.

> **Live app:** https://nayoncodex.github.io/DOCMIFY/ — the app runs directly in your browser via GitHub Pages, no download needed.

## 🗂 Files

| File | What it does |
|---|---|
| `index.html` | App UI + SEO meta / Open Graph tags |
| `styles.css` | Mobile-first design, dark/light theme |
| `app.js` | All logic: viewing, merge, split, rotate, images to PDF, text stamp |
| `manifest.json` | PWA manifest (installable) |
| `sw.js` | Service worker (offline cache for the app shell only) |
| `icon.svg` | App icon |
| `sitemap.xml` / `robots.txt` | Search-engine discoverability |

## 🔒 Privacy

Your files are processed **100% in your browser** (PDF.js for viewing, pdf-lib for editing). Nothing is uploaded to any server — files never leave your device. Downloads are created locally in your browser.

## 🛠 Built with

Plain HTML, CSS and JavaScript — no framework, no build step, no server.
- [PDF.js 3.11.174](https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js) (CDN) — PDF viewing and rendering
- [pdf-lib 1.17.1](https://cdnjs.cloudflare.com/ajax/libs/pdf-lib/1.17.1/pdf-lib.min.js) (CDN) — merge, split, rotate, images to PDF, text stamps

## 👤 Author

**Nayon Ahamed — NayonCodeX**
- GitHub: https://github.com/NayonCodeX
- Email: treadingnayon@gmail.com
- Company: NayonCodeX Technologies, Bangladesh

## 📄 License

Free to use and share. See the app for details.
