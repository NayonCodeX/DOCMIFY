<div align="center">

# 📄 Docmify — Free PDF Tools

**Free all-in-one PDF tools that run 100% in your browser — view, merge, split, rotate, images to PDF and text stamps. No upload, no account.**

[![Version](https://img.shields.io/badge/version-v1.1.0-blue)](https://github.com/NayonCodeX/DOCMIFY/releases/tag/v1.1.0)
[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)
[![PWA](https://img.shields.io/badge/PWA-installable-purple)](https://nayoncodex.github.io/DOCMIFY/)
[![Platform](https://img.shields.io/badge/platform-Web-lightgrey)](https://nayoncodex.github.io/DOCMIFY/)

[🌐 **Live Demo**](https://nayoncodex.github.io/DOCMIFY/) &nbsp;·&nbsp; [⬇️ **Download Docmify (ZIP)**](https://github.com/NayonCodeX/DOCMIFY/archive/refs/heads/main.zip)

![Docmify preview](og-image.png)

</div>

> ডকমিফাই — পিডিএফ টুলস সম্পূর্ণ আপনার ব্রাউজারেই চলে। কোনো অ্যাকাউন্ট লাগে না, ফাইল কোথাও আপলোড হয় না।

## ✨ Features

- **📖 View PDF** — read any PDF in the browser, page by page, with page navigation, zoom in/out, fit width and clickable page thumbnails
- **📋 Copy page text** — copy the text of the page you are viewing to the clipboard
- **🔗 Merge PDFs** — combine two or more PDFs into one, in the order you choose (reorder with up/down buttons)
- **✂️ Split / Extract pages** — pick pages like `1,3,5-7` and save them as a new PDF
- **🔄 Rotate pages** — rotate selected pages (or all pages) by 90°, 180° or 270°
- **🖼️ Images to PDF** — turn JPG/PNG images into a PDF, one image per page, in your chosen order, on A4 or US Letter page size
- **✍️ Text stamp** — write text on any page (title, note or watermark), with position, size and colour you choose
- **📂 Drag & drop** — drop PDF or image files straight onto the app, or use the file picker
- **📊 File info** — see each file's name, page count or image size, and file size
- **📥 Results & downloads** — every finished PDF appears in the results list with a download button
- **🌙 Dark / Light mode**
- **📴 Works offline** — PWA manifest + service worker, installable on phone and desktop. The PDF libraries (PDF.js and pdf-lib) are bundled locally in `vendor/`, so all PDF tools work fully offline
- **📱 Mobile-first, responsive** — designed for phones first, works on desktop too
- **🌐 Bangla + English** — UI text in both languages where sensible

## 📸 Preview

The banner above is the app's preview image. The best way to see Docmify is the **[live demo](https://nayoncodex.github.io/DOCMIFY/)** — it runs entirely in your browser, no download needed.

## 🚀 Install & Use

No build step, no install, no server — anyone can download and use it:

1. **Download:** click the green **Code** button on GitHub → **Download ZIP** (or use the [direct ZIP link](https://github.com/NayonCodeX/DOCMIFY/archive/refs/heads/main.zip)), then unzip it.
   Or clone it:
   ```bash
   git clone https://github.com/NayonCodeX/DOCMIFY.git
   cd DOCMIFY
   ```
2. **Open:** double-click `index.html` — the app opens in your browser. Everything works offline; no internet needed.
3. **Install on your phone (optional):** in Chrome/Edge on Android or desktop, use the **Install** button in the app (or the browser's "Install app" menu) to add it to your home screen.
4. **Use:** drop a PDF or image onto the app, then pick a tool:
   - **View:** tap **View** on any PDF to read it — use ‹ Prev / Next ›, zoom, or tap a thumbnail. Use **Copy page text** to copy a page's text.
   - **Merge:** tick two or more PDFs, arrange the order with ↑ ↓, tap **Merge**.
   - **Split:** choose a PDF, type pages like `1,3,5-7`, tap **Extract pages to new PDF**.
   - **Rotate:** choose a PDF, type pages (or leave empty for all pages), pick an angle, tap **Rotate and download**.
   - **Images to PDF:** add JPG/PNG images, pick A4 or US Letter page size, arrange the order, tap **Create PDF from images**.
   - **Text stamp:** choose a PDF, page, text, position, size and colour, tap **Add stamp and download**.
   - Every result downloads automatically and also stays in the **Results** list until you clear it.

## 🗂 Files

| File | What it does |
|---|---|
| `index.html` | App UI + SEO meta / Open Graph tags |
| `styles.css` | Mobile-first design, dark/light theme |
| `app.js` | All logic: viewing, merge, split, rotate, images to PDF, text stamp |
| `manifest.json` | PWA manifest (installable) |
| `sw.js` | Service worker (offline cache) |
| `icon.svg` | App icon |
| `og-image.png` | Preview / social-sharing image |
| `vendor/` | PDF.js and pdf-lib bundled locally — no CDN needed |
| `sitemap.xml` / `robots.txt` | Search-engine discoverability |
| `LICENSE` | MIT License |

## 🔒 Privacy

Your files are processed **100% in your browser** (PDF.js for viewing, pdf-lib for editing). Nothing is uploaded to any server — files never leave your device. Downloads are created locally in your browser.

## 🛠 Built with

Plain HTML, CSS and JavaScript — no framework, no build step, no server.
- PDF.js 3.11.174 (bundled in `vendor/`) — PDF viewing and rendering
- pdf-lib 1.17.1 (bundled in `vendor/`) — merge, split, rotate, images to PDF, text stamps

## 👤 Credit

<div align="center">

**Made by Nayon Ahamed · NayonCodeX**

[GitHub](https://github.com/NayonCodeX) · [Facebook](https://facebook.com/NayonAhamedOfficial)

</div>

## 📄 License

Free to use and share under the **MIT License** — see [LICENSE](LICENSE).
