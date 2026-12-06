/* Docmify — free PDF tools, 100% client-side.
 * PDF viewing uses PDF.js, PDF editing uses pdf-lib.
 * No file is ever uploaded: everything runs in this browser. */
'use strict';

var PDFJS_WORKER = 'vendor/pdf.worker.min.js';
var MAX_THUMBS = 60;

function $(id) { return document.getElementById(id); }
function tick() { return new Promise(function (r) { setTimeout(r, 0); }); }
function formatBytes(n) {
  if (n < 1024) return n + ' B';
  if (n < 1024 * 1024) return (n / 1024).toFixed(1) + ' KB';
  return (n / (1024 * 1024)).toFixed(1) + ' MB';
}
function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
  });
}
function hexToRgb(hex) {
  var m = /^#?([0-9a-f]{6})$/i.exec(hex || '');
  if (!m) return { r: 0.84, g: 0.21, b: 0.17 };
  var v = parseInt(m[1], 16);
  return { r: ((v >> 16) & 255) / 255, g: ((v >> 8) & 255) / 255, b: (v & 255) / 255 };
}

/* ---------- status, progress, toast ---------- */
var toastTimer = null;
function toast(msg) {
  var t = $('toast');
  t.textContent = msg;
  t.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(function () { t.classList.add('hidden'); }, 3500);
}
function setStatus(msg) { $('statusText').textContent = msg; }
function setProgress(frac) {
  var wrap = $('progressWrap'), bar = $('progressBar');
  if (frac === null || frac === undefined) { wrap.classList.add('hidden'); return; }
  wrap.classList.remove('hidden');
  bar.style.width = Math.max(0, Math.min(1, frac)) * 100 + '%';
}
function busy(btn, on) {
  if (btn) btn.disabled = on;
}

/* ---------- state ---------- */
var files = []; /* {id, name, size, kind:'pdf'|'image', bytes:Uint8Array, pageCount, width, height, mergeSelected} */
var nextId = 1;
var results = []; /* {name, url, size} */
var viewer = { fileId: null, pdfDoc: null, page: 1, scale: 1, rendering: false, queued: null };
var thumbToken = 0; /* bumped whenever a new file is opened, so a stale thumbnail run stops */
var deferredPrompt = null;

/* ---------- library check ---------- */
function libsReady() {
  if (typeof pdfjsLib === 'undefined') { setStatus('Error: PDF.js failed to load. Reload the page and try again.'); return false; }
  if (typeof PDFLib === 'undefined') { setStatus('Error: pdf-lib failed to load. Reload the page and try again.'); return false; }
  return true;
}
if (typeof pdfjsLib !== 'undefined') {
  pdfjsLib.GlobalWorkerOptions.workerSrc = PDFJS_WORKER;
}

/* ---------- downloads & results ---------- */
function downloadBytes(bytes, filename) {
  var blob = new Blob([bytes], { type: 'application/pdf' });
  var url = URL.createObjectURL(blob);
  var a = document.createElement('a');
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(function () { URL.revokeObjectURL(url); }, 60000);
  addResult(filename, url, blob.size);
}
function addResult(name, url, size) {
  results.push({ name: name, url: url, size: size });
  renderResults();
  toast('Done — ' + name + ' is ready to download.');
}
function renderResults() {
  var list = $('resultsList');
  list.innerHTML = '';
  $('resultsEmpty').classList.toggle('hidden', results.length > 0);
  $('clearResultsBtn').classList.toggle('hidden', results.length === 0);
  results.forEach(function (r, i) {
    var li = document.createElement('li');
    li.className = 'file-item';
    li.innerHTML = '<span class="file-name">' + escapeHtml(r.name) + '</span>' +
      '<span class="file-meta">' + formatBytes(r.size) + '</span>';
    var dl = document.createElement('a');
    dl.className = 'btn small primary';
    dl.href = r.url; dl.download = r.name; dl.textContent = 'Download';
    var rm = document.createElement('button');
    rm.className = 'btn small'; rm.type = 'button'; rm.textContent = 'Remove';
    rm.addEventListener('click', function () {
      URL.revokeObjectURL(results[i].url);
      results.splice(i, 1);
      renderResults();
    });
    var acts = document.createElement('span');
    acts.className = 'file-actions';
    acts.appendChild(dl); acts.appendChild(rm);
    li.appendChild(acts);
    list.appendChild(li);
  });
}
$('clearResultsBtn').addEventListener('click', function () {
  results.forEach(function (r) { URL.revokeObjectURL(r.url); });
  results = [];
  renderResults();
});

/* ---------- file intake ---------- */
function kindOf(file) {
  var name = file.name.toLowerCase();
  if (file.type === 'application/pdf' || name.endsWith('.pdf')) return 'pdf';
  if (file.type === 'image/jpeg' || file.type === 'image/png' || name.endsWith('.jpg') || name.endsWith('.jpeg') || name.endsWith('.png')) return 'image';
  return null;
}
function loadImageDims(bytes, mime) {
  return new Promise(function (resolve, reject) {
    var url = URL.createObjectURL(new Blob([bytes], { type: mime }));
    var img = new Image();
    img.onload = function () { URL.revokeObjectURL(url); resolve({ width: img.naturalWidth, height: img.naturalHeight }); };
    img.onerror = function () { URL.revokeObjectURL(url); reject(new Error('Could not read this image file.')); };
    img.src = url;
  });
}
async function addFile(file) {
  var kind = kindOf(file);
  if (!kind) {
    setStatus('Skipped "' + file.name + '": only PDF, JPG and PNG files are supported.');
    toast('Only PDF, JPG and PNG files are supported.');
    return;
  }
  setStatus('Reading ' + file.name + '…');
  var buf;
  try { buf = new Uint8Array(await file.arrayBuffer()); }
  catch (e) { setStatus('Could not read "' + file.name + '".'); return; }
  var rec = { id: nextId++, name: file.name, size: file.size, kind: kind, bytes: buf, pageCount: 0, width: 0, height: 0, mergeSelected: false };
  try {
    if (kind === 'pdf') {
      var doc = await PDFLib.PDFDocument.load(buf);
      rec.pageCount = doc.getPageCount();
    } else {
      var dims = await loadImageDims(buf, file.type || (file.name.toLowerCase().endsWith('.png') ? 'image/png' : 'image/jpeg'));
      rec.width = dims.width; rec.height = dims.height;
    }
  } catch (e) {
    setStatus('Could not open "' + file.name + '": ' + (e && e.message ? e.message : 'invalid or damaged file.'));
    toast('Could not open "' + file.name + '" — it may be damaged or password-protected.');
    return;
  }
  files.push(rec);
  if (kind === 'pdf') rec.mergeSelected = true;
  renderAll();
  setStatus('Added "' + rec.name + '" (' + (kind === 'pdf' ? rec.pageCount + ' pages, ' : rec.width + '×' + rec.height + ', ') + formatBytes(rec.size) + ').');
}
async function handleFiles(list) {
  if (!libsReady()) return;
  for (var i = 0; i < list.length; i++) { await addFile(list[i]); await tick(); }
}

/* ---------- file lists ---------- */
function moveFile(id, dir) {
  var i = files.findIndex(function (f) { return f.id === id; });
  var j = i + dir;
  if (i < 0 || j < 0 || j >= files.length) return;
  var tmp = files[i]; files[i] = files[j]; files[j] = tmp;
  renderAll();
}
function removeFile(id) {
  var i = files.findIndex(function (f) { return f.id === id; });
  if (i < 0) return;
  var gone = files.splice(i, 1)[0];
  if (viewer.fileId === id) closeViewer();
  renderAll();
  setStatus('Removed "' + gone.name + '".');
}
function fileRow(f, opts) {
  var li = document.createElement('li');
  li.className = 'file-item';
  var meta = f.kind === 'pdf' ? f.pageCount + ' pages' : f.width + '×' + f.height + ' px';
  li.innerHTML = '<span class="file-kind">' + (f.kind === 'pdf' ? 'PDF' : 'IMG') + '</span>' +
    '<span class="file-name">' + escapeHtml(f.name) + '</span>' +
    '<span class="file-meta">' + meta + ' • ' + formatBytes(f.size) + '</span>';
  var acts = document.createElement('span');
  acts.className = 'file-actions';
  if (opts.checkbox) {
    var cb = document.createElement('input');
    cb.type = 'checkbox'; cb.checked = !!f.mergeSelected; cb.setAttribute('aria-label', 'Include ' + f.name + ' in merge');
    cb.addEventListener('change', function () { f.mergeSelected = cb.checked; refreshMergeButton(); });
    acts.appendChild(cb);
  }
  if (opts.view && f.kind === 'pdf') {
    var vb = document.createElement('button');
    vb.className = 'btn small'; vb.type = 'button'; vb.textContent = 'View';
    vb.addEventListener('click', function () { openViewer(f.id); });
    acts.appendChild(vb);
  }
  if (opts.reorder) {
    var up = document.createElement('button');
    up.className = 'btn small'; up.type = 'button'; up.textContent = '↑'; up.setAttribute('aria-label', 'Move up');
    up.addEventListener('click', function () { moveFile(f.id, -1); });
    var down = document.createElement('button');
    down.className = 'btn small'; down.type = 'button'; down.textContent = '↓'; down.setAttribute('aria-label', 'Move down');
    down.addEventListener('click', function () { moveFile(f.id, 1); });
    acts.appendChild(up); acts.appendChild(down);
  }
  var rm = document.createElement('button');
  rm.className = 'btn small'; rm.type = 'button'; rm.textContent = 'Remove';
  rm.addEventListener('click', function () { removeFile(f.id); });
  acts.appendChild(rm);
  li.appendChild(acts);
  return li;
}
function renderFileList() {
  var list = $('filesList');
  list.innerHTML = '';
  $('emptyFiles').classList.toggle('hidden', files.length > 0);
  $('clearFilesBtn').classList.toggle('hidden', files.length === 0);
  files.forEach(function (f) { list.appendChild(fileRow(f, { view: true, reorder: true })); });
}
function renderMergeList() {
  var list = $('mergeList');
  list.innerHTML = '';
  var pdfs = files.filter(function (f) { return f.kind === 'pdf'; });
  $('mergeEmpty').classList.toggle('hidden', pdfs.length > 0);
  pdfs.forEach(function (f) { list.appendChild(fileRow(f, { checkbox: true, reorder: true })); });
  refreshMergeButton();
}
function refreshMergeButton() {
  var n = files.filter(function (f) { return f.kind === 'pdf' && f.mergeSelected; }).length;
  $('mergeBtn').disabled = n < 2;
  $('mergeBtn').textContent = n >= 2 ? 'Merge ' + n + ' PDFs' : 'Merge selected PDFs';
}
function renderImageList() {
  var list = $('imageList');
  list.innerHTML = '';
  var imgs = files.filter(function (f) { return f.kind === 'image'; });
  $('imagesEmpty').classList.toggle('hidden', imgs.length > 0);
  imgs.forEach(function (f) { list.appendChild(fileRow(f, { reorder: true })); });
  $('imagesBtn').disabled = imgs.length === 0;
}
function refreshPdfSelects() {
  var pdfs = files.filter(function (f) { return f.kind === 'pdf'; });
  [['splitFile'], ['rotateFile'], ['stampFile']].forEach(function (pair) {
    var sel = $(pair[0]);
    var prev = sel.value;
    sel.innerHTML = '';
    if (pdfs.length === 0) {
      var o = document.createElement('option');
      o.value = ''; o.textContent = '— add a PDF first —';
      sel.appendChild(o);
    } else {
      pdfs.forEach(function (f) {
        var o = document.createElement('option');
        o.value = String(f.id); o.textContent = f.name + ' (' + f.pageCount + ' pages)';
        sel.appendChild(o);
      });
      if (prev) sel.value = prev;
    }
  });
}
function renderAll() {
  renderFileList();
  renderMergeList();
  renderImageList();
  refreshPdfSelects();
}
$('clearFilesBtn').addEventListener('click', function () {
  closeViewer();
  files = [];
  renderAll();
  setStatus('All files cleared.');
});

/* ---------- picker & drag & drop ---------- */
$('pickBtn').addEventListener('click', function () { $('fileInput').click(); });
$('dropZone').addEventListener('click', function (e) {
  if (e.target !== $('pickBtn') && e.target !== $('fileInput')) $('fileInput').click();
});
$('dropZone').addEventListener('keydown', function (e) {
  if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); $('fileInput').click(); }
});
$('fileInput').addEventListener('change', function () {
  handleFiles(this.files);
  this.value = '';
});
['dragenter', 'dragover'].forEach(function (ev) {
  $('dropZone').addEventListener(ev, function (e) { e.preventDefault(); $('dropZone').classList.add('drag'); });
});
['dragleave', 'drop'].forEach(function (ev) {
  $('dropZone').addEventListener(ev, function (e) { e.preventDefault(); $('dropZone').classList.remove('drag'); });
});
$('dropZone').addEventListener('drop', function (e) {
  if (e.dataTransfer && e.dataTransfer.files) handleFiles(e.dataTransfer.files);
});

/* ---------- PDF viewer (PDF.js) ---------- */
function closeViewer() {
  viewer.fileId = null; viewer.pdfDoc = null; viewer.page = 1;
  $('viewerControls').classList.add('hidden');
  $('viewerWrap').classList.add('hidden');
  $('thumbs').innerHTML = '';
  $('thumbsNote').classList.add('hidden');
  $('viewerFileName').textContent = '';
  $('viewerEmpty').classList.remove('hidden');
}
async function openViewer(id) {
  if (!libsReady()) return;
  var f = files.find(function (x) { return x.id === id; });
  if (!f || f.kind !== 'pdf') return;
  setStatus('Opening "' + f.name + '"…');
  try {
    var pdf = await pdfjsLib.getDocument({ data: f.bytes }).promise;
    viewer.fileId = id; viewer.pdfDoc = pdf; viewer.page = 1; viewer.scale = 1;
    $('viewerEmpty').classList.add('hidden');
    $('viewerControls').classList.remove('hidden');
    $('viewerWrap').classList.remove('hidden');
    $('viewerFileName').textContent = f.name + ' — ' + pdf.numPages + ' pages';
    $('pageInput').max = pdf.numPages;
    updatePageUI();
    await renderPage();
    renderThumbs();
    setStatus('Viewing "' + f.name + '".');
    $('viewerWrap').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  } catch (e) {
    setStatus('Could not display "' + f.name + '": ' + (e && e.message ? e.message : 'invalid PDF.'));
    toast('Could not display this PDF.');
  }
}
function updatePageUI() {
  var total = viewer.pdfDoc ? viewer.pdfDoc.numPages : 1;
  $('pageInput').value = viewer.page;
  $('pageCountText').textContent = 'of ' + total;
  $('zoomText').textContent = Math.round(viewer.scale * 100) + '%';
  $('prevPageBtn').disabled = viewer.page <= 1;
  $('nextPageBtn').disabled = viewer.page >= total;
}
async function renderPage() {
  if (!viewer.pdfDoc) return;
  if (viewer.rendering) { viewer.queued = true; return; }
  viewer.rendering = true;
  try {
    var page = await viewer.pdfDoc.getPage(viewer.page);
    var viewport = page.getViewport({ scale: viewer.scale });
    var canvas = $('pdfCanvas');
    var ctx = canvas.getContext('2d');
    canvas.width = Math.floor(viewport.width);
    canvas.height = Math.floor(viewport.height);
    canvas.style.width = '100%';
    canvas.style.height = 'auto';
    await page.render({ canvasContext: ctx, viewport: viewport }).promise;
  } catch (e) {
    setStatus('Could not render page ' + viewer.page + '.');
  }
  viewer.rendering = false;
  updatePageUI();
  if (viewer.queued) { viewer.queued = null; renderPage(); }
}
async function renderThumbs() {
  var box = $('thumbs');
  box.innerHTML = '';
  $('thumbsNote').classList.add('hidden');
  if (!viewer.pdfDoc) return;
  var token = ++thumbToken; /* opening another file invalidates this run */
  var total = viewer.pdfDoc.numPages;
  var count = Math.min(total, MAX_THUMBS);
  if (total > MAX_THUMBS) {
    var note = $('thumbsNote');
    note.textContent = 'Showing thumbnails for the first ' + MAX_THUMBS + ' of ' + total + ' pages.';
    note.classList.remove('hidden');
  }
  for (var n = 1; n <= count; n++) {
    if (token !== thumbToken) return; /* a newer file was opened — stop */
    try {
      var page = await viewer.pdfDoc.getPage(n);
      var viewport = page.getViewport({ scale: 0.18 });
      var c = document.createElement('canvas');
      c.width = Math.floor(viewport.width); c.height = Math.floor(viewport.height);
      await page.render({ canvasContext: c.getContext('2d'), viewport: viewport }).promise;
      var b = document.createElement('button');
      b.className = 'thumb'; b.type = 'button'; b.setAttribute('aria-label', 'Go to page ' + n);
      b.dataset.page = String(n);
      var cap = document.createElement('span'); cap.textContent = String(n);
      b.appendChild(c); b.appendChild(cap);
      b.addEventListener('click', function () {
        viewer.page = parseInt(this.dataset.page, 10);
        renderPage();
        markActiveThumb();
      });
      box.appendChild(b);
    } catch (e) { /* skip a page that will not render */ }
    if (token !== thumbToken) return;
    if (n % 5 === 0) await tick();
  }
  if (token !== thumbToken) return;
  markActiveThumb();
}
function markActiveThumb() {
  Array.prototype.forEach.call($('thumbs').children, function (b) {
    b.classList.toggle('active', parseInt(b.dataset.page, 10) === viewer.page);
  });
}
$('prevPageBtn').addEventListener('click', function () {
  if (viewer.page > 1) { viewer.page--; renderPage(); markActiveThumb(); }
});
$('nextPageBtn').addEventListener('click', function () {
  if (viewer.pdfDoc && viewer.page < viewer.pdfDoc.numPages) { viewer.page++; renderPage(); markActiveThumb(); }
});
$('pageInput').addEventListener('change', function () {
  if (!viewer.pdfDoc) return;
  var n = parseInt(this.value, 10);
  if (isNaN(n)) n = 1;
  viewer.page = Math.max(1, Math.min(viewer.pdfDoc.numPages, n));
  renderPage(); markActiveThumb();
});
$('zoomInBtn').addEventListener('click', function () {
  viewer.scale = Math.min(3, viewer.scale + 0.25); renderPage();
});
$('zoomOutBtn').addEventListener('click', function () {
  viewer.scale = Math.max(0.5, viewer.scale - 0.25); renderPage();
});
$('fitWidthBtn').addEventListener('click', async function () {
  if (!viewer.pdfDoc) return;
  try {
    var page = await viewer.pdfDoc.getPage(viewer.page);
    var vp = page.getViewport({ scale: 1 });
    var avail = $('viewerWrap').clientWidth - 16; /* container padding */
    viewer.scale = (vp.width > 0 && avail > 0)
      ? Math.max(0.5, Math.min(3, avail / vp.width))
      : 1;
  } catch (e) { viewer.scale = 1; }
  renderPage();
});
$('copyTextBtn').addEventListener('click', async function () {
  if (!viewer.pdfDoc) { toast('Open a PDF first.'); return; }
  try {
    var page = await viewer.pdfDoc.getPage(viewer.page);
    var content = await page.getTextContent();
    var text = content.items.map(function (it) { return it.str; }).join(' ');
    if (!text.trim()) { toast('No text on this page to copy.'); return; }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
      toast('Page ' + viewer.page + ' text copied.');
    } else {
      toast('Copying is not supported in this browser.');
    }
  } catch (e) {
    toast('Could not read the text on this page.');
  }
});

/* ---------- page-range parser ---------- */
/* "1,3,5-7" -> [0, 2, 4, 5, 6] (0-based, sorted, unique). Returns null on bad input. */
function parsePageSpec(spec, pageCount) {
  if (spec === null || spec === undefined) return null;
  spec = String(spec).trim();
  if (spec === '') return null; /* empty = "all pages" for rotate; invalid for split */
  var out = [];
  var parts = spec.split(',');
  for (var i = 0; i < parts.length; i++) {
    var p = parts[i].trim();
    if (!p) return null;
    var m = /^(\d+)\s*-\s*(\d+)$/.exec(p);
    if (m) {
      var a = parseInt(m[1], 10), b = parseInt(m[2], 10);
      if (a < 1 || b < 1 || a > b) return null;
      for (var n = a; n <= b; n++) out.push(n - 1);
    } else if (/^\d+$/.test(p)) {
      out.push(parseInt(p, 10) - 1);
    } else {
      return null;
    }
  }
  var uniq = [];
  out.forEach(function (v) { if (uniq.indexOf(v) === -1) uniq.push(v); });
  uniq.sort(function (x, y) { return x - y; });
  if (uniq.length === 0) return null;
  if (uniq[uniq.length - 1] >= pageCount || uniq[0] < 0) return null;
  return uniq;
}
function selectedPdf(selectId) {
  var id = parseInt($(selectId).value, 10);
  if (isNaN(id)) return null;
  return files.find(function (f) { return f.id === id && f.kind === 'pdf'; }) || null;
}
function outName(base, suffix) {
  return base.replace(/\.pdf$/i, '') + suffix + '.pdf';
}

/* ---------- merge ---------- */
$('mergeBtn').addEventListener('click', async function () {
  if (!libsReady()) return;
  var chosen = files.filter(function (f) { return f.kind === 'pdf' && f.mergeSelected; });
  if (chosen.length < 2) { setStatus('Pick at least two PDFs to merge.'); toast('Pick at least two PDFs to merge.'); return; }
  var btn = $('mergeBtn');
  busy(btn, true); setProgress(0); setStatus('Merging ' + chosen.length + ' PDFs…');
  try {
    var out = await PDFLib.PDFDocument.create();
    for (var i = 0; i < chosen.length; i++) {
      var src = await PDFLib.PDFDocument.load(chosen[i].bytes);
      var idx = [];
      for (var p = 0; p < src.getPageCount(); p++) idx.push(p);
      var pages = await out.copyPages(src, idx);
      pages.forEach(function (pg) { out.addPage(pg); });
      setProgress((i + 1) / chosen.length);
      await tick();
    }
    var bytes = await out.save();
    setProgress(null);
    downloadBytes(bytes, 'docmify-merged.pdf');
    setStatus('Merged ' + chosen.length + ' PDFs into docmify-merged.pdf (' + formatBytes(bytes.length) + ').');
  } catch (e) {
    setProgress(null);
    setStatus('Merge failed: ' + (e && e.message ? e.message : 'unknown error.'));
    toast('Merge failed — one of the PDFs may be damaged or encrypted.');
  }
  busy(btn, false);
});

/* ---------- split / extract ---------- */
$('splitBtn').addEventListener('click', async function () {
  if (!libsReady()) return;
  var f = selectedPdf('splitFile');
  if (!f) { setStatus('Add a PDF first, then choose it to split.'); toast('Add a PDF first.'); return; }
  var idx = parsePageSpec($('splitPages').value, f.pageCount);
  if (!idx) {
    setStatus('Invalid page list. Use numbers and ranges like "1,3,5-7" within 1–' + f.pageCount + '.');
    toast('Invalid page list — try e.g. 1,3,5-7');
    return;
  }
  var btn = $('splitBtn');
  busy(btn, true); setStatus('Extracting ' + idx.length + ' page(s) from "' + f.name + '"…');
  try {
    var src = await PDFLib.PDFDocument.load(f.bytes);
    var out = await PDFLib.PDFDocument.create();
    var pages = await out.copyPages(src, idx);
    pages.forEach(function (pg) { out.addPage(pg); });
    var bytes = await out.save();
    downloadBytes(bytes, outName(f.name, '-extracted'));
    setStatus('Extracted ' + idx.length + ' page(s) into ' + outName(f.name, '-extracted') + ' (' + formatBytes(bytes.length) + ').');
  } catch (e) {
    setStatus('Extract failed: ' + (e && e.message ? e.message : 'unknown error.'));
    toast('Extract failed.');
  }
  busy(btn, false);
});

/* ---------- rotate ---------- */
$('rotateBtn').addEventListener('click', async function () {
  if (!libsReady()) return;
  var f = selectedPdf('rotateFile');
  if (!f) { setStatus('Add a PDF first, then choose it to rotate.'); toast('Add a PDF first.'); return; }
  var spec = $('rotatePages').value.trim();
  var idx = null;
  if (spec !== '') {
    idx = parsePageSpec(spec, f.pageCount);
    if (!idx) {
      setStatus('Invalid page list. Use numbers and ranges like "2,4-5" within 1–' + f.pageCount + ', or leave empty for all pages.');
      toast('Invalid page list.');
      return;
    }
  }
  var angle = parseInt($('rotateAngle').value, 10) || 90;
  var btn = $('rotateBtn');
  busy(btn, true); setStatus('Rotating ' + (idx ? idx.length + ' page(s)' : 'all pages') + ' of "' + f.name + '" by ' + angle + '°…');
  try {
    var doc = await PDFLib.PDFDocument.load(f.bytes);
    var targets = idx || (function () { var a = []; for (var i = 0; i < doc.getPageCount(); i++) a.push(i); return a; })();
    targets.forEach(function (i) { doc.getPage(i).setRotation(PDFLib.degrees(angle)); });
    var bytes = await doc.save();
    downloadBytes(bytes, outName(f.name, '-rotated'));
    setStatus('Rotated ' + targets.length + ' page(s) by ' + angle + '° — saved as ' + outName(f.name, '-rotated') + ' (' + formatBytes(bytes.length) + ').');
  } catch (e) {
    setStatus('Rotate failed: ' + (e && e.message ? e.message : 'unknown error.'));
    toast('Rotate failed.');
  }
  busy(btn, false);
});

/* ---------- images to PDF ---------- */
$('imagesBtn').addEventListener('click', async function () {
  if (!libsReady()) return;
  var imgs = files.filter(function (f) { return f.kind === 'image'; });
  if (imgs.length === 0) { setStatus('Add at least one JPG or PNG image first.'); toast('Add an image first.'); return; }
  var btn = $('imagesBtn');
  busy(btn, true); setProgress(0); setStatus('Building PDF from ' + imgs.length + ' image(s)…');
  try {
    var out = await PDFLib.PDFDocument.create();
    var pageSize = $('imagePageSize').value === 'LETTER' ? PDFLib.PageSizes.Letter : PDFLib.PageSizes.A4;
    var pageLabel = $('imagePageSize').value === 'LETTER' ? 'US Letter' : 'A4';
    var margin = 24;
    var maxW = pageSize[0] - margin * 2, maxH = pageSize[1] - margin * 2;
    for (var i = 0; i < imgs.length; i++) {
      var f = imgs[i];
      var isPng = f.name.toLowerCase().endsWith('.png') || f.bytes[0] === 0x89;
      var img = isPng ? await out.embedPng(f.bytes) : await out.embedJpg(f.bytes);
      var dims = img.scaleToFit(maxW, maxH);
      var page = out.addPage(pageSize);
      page.drawImage(img, {
        x: (pageSize[0] - dims.width) / 2,
        y: (pageSize[1] - dims.height) / 2,
        width: dims.width,
        height: dims.height
      });
      setProgress((i + 1) / imgs.length);
      await tick();
    }
    var bytes = await out.save();
    setProgress(null);
    downloadBytes(bytes, 'docmify-images.pdf');
    setStatus('Created docmify-images.pdf (' + pageLabel + ') from ' + imgs.length + ' image(s) (' + formatBytes(bytes.length) + ').');
  } catch (e) {
    setProgress(null);
    setStatus('Images-to-PDF failed: ' + (e && e.message ? e.message : 'unknown error.'));
    toast('Could not convert these images — try JPG or PNG files.');
  }
  busy(btn, false);
});

/* ---------- text stamp ---------- */
$('stampBtn').addEventListener('click', async function () {
  if (!libsReady()) return;
  var f = selectedPdf('stampFile');
  if (!f) { setStatus('Add a PDF first, then choose it to stamp.'); toast('Add a PDF first.'); return; }
  var text = $('stampText').value.trim();
  if (!text) { setStatus('Type the text you want to stamp on the page.'); toast('Type the stamp text first.'); return; }
  var pageNo = parseInt($('stampPage').value, 10);
  if (isNaN(pageNo) || pageNo < 1 || pageNo > f.pageCount) {
    setStatus('Page number must be between 1 and ' + f.pageCount + '.');
    toast('Page number must be between 1 and ' + f.pageCount + '.');
    return;
  }
  var size = parseInt($('stampSize').value, 10);
  if (isNaN(size) || size < 8 || size > 120) size = 36;
  var pos = $('stampPos').value;
  var col = hexToRgb($('stampColor').value);
  var btn = $('stampBtn');
  busy(btn, true); setStatus('Adding stamp to page ' + pageNo + ' of "' + f.name + '"…');
  try {
    var doc = await PDFLib.PDFDocument.load(f.bytes);
    var font = await doc.embedFont(PDFLib.StandardFonts.HelveticaBold);
    var page = doc.getPage(pageNo - 1);
    var pw = page.getWidth(), ph = page.getHeight();
    var tw = font.widthOfTextAtSize(text, size);
    var x = 36, y = ph - 72;
    if (pos === 'center') { x = (pw - tw) / 2; y = ph / 2; }
    else if (pos === 'top-center') { x = (pw - tw) / 2; y = ph - 72; }
    else if (pos === 'bottom-center') { x = (pw - tw) / 2; y = 48; }
    else if (pos === 'top-left') { x = 36; y = ph - 72; }
    else if (pos === 'bottom-left') { x = 36; y = 48; }
    else if (pos === 'bottom-right') { x = pw - tw - 36; y = 48; }
    x = Math.max(12, Math.min(x, pw - tw - 12));
    y = Math.max(12, Math.min(y, ph - size - 12));
    page.drawText(text, {
      x: x, y: y, size: size, font: font,
      color: PDFLib.rgb(col.r, col.g, col.b)
    });
    var bytes = await doc.save();
    downloadBytes(bytes, outName(f.name, '-stamped'));
    setStatus('Stamp added on page ' + pageNo + ' — saved as ' + outName(f.name, '-stamped') + ' (' + formatBytes(bytes.length) + ').');
  } catch (e) {
    setStatus('Stamp failed: ' + (e && e.message ? e.message : 'unknown error.'));
    toast('Stamp failed.');
  }
  busy(btn, false);
});

/* ---------- theme ---------- */
function applyTheme(t) {
  document.documentElement.setAttribute('data-theme', t);
  $('themeBtn').textContent = t === 'dark' ? 'Light' : 'Dark';
  try { localStorage.setItem('docmify-theme', t); } catch (e) { /* storage unavailable */ }
}
$('themeBtn').addEventListener('click', function () {
  var cur = document.documentElement.getAttribute('data-theme') || 'light';
  applyTheme(cur === 'dark' ? 'light' : 'dark');
});
try {
  var saved = localStorage.getItem('docmify-theme');
  if (saved === 'dark' || saved === 'light') applyTheme(saved);
} catch (e) { /* storage unavailable */ }

/* ---------- install prompt ---------- */
window.addEventListener('beforeinstallprompt', function (e) {
  e.preventDefault();
  deferredPrompt = e;
  $('installBtn').classList.remove('hidden');
});
$('installBtn').addEventListener('click', async function () {
  if (!deferredPrompt) return;
  deferredPrompt.prompt();
  await deferredPrompt.userChoice;
  deferredPrompt = null;
  $('installBtn').classList.add('hidden');
});

/* ---------- service worker (same-origin app shell only) ---------- */
if ('serviceWorker' in navigator) {
  window.addEventListener('load', function () {
    navigator.serviceWorker.register('sw.js').catch(function () { /* offline cache unavailable */ });
  });
}

renderAll();
