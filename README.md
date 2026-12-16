# OCD-PC (Phase 1)
Run: `python3 -m http.server 8000`, then open http://localhost:8000 (opening index.html directly will not work).
Deploy: Cloudflare Pages or Vercel, no framework, no build command, output directory = project root. HTTPS is required.

Works: folder selection and reconnect, recursive scan (pause, cancel, errors), categories, storage bar, largest files,
filename/metadata search, exact duplicates (SHA-256, files up to 500 MB), light/dark theme, read-only import fallback.
Browsers: Chrome and Edge support folder handles (Brave may need its File System Access flag). Firefox and Safari use import.
Duplicate detection needs `Map.groupBy` (current browser versions).

Not built yet: content extraction, AI/LLM and embeddings, similarity and version detection, project relationships,
organisation plans and file operations, undo, rules, PWA/offline.
Next: Phase 2 (document extraction, previews, code analysis).

## Version 2: how to test
Run `python3 make_sample.py`, select `ocd-sample` in the app, then try My Folders, Duplicates, Organise, Apply, and Activity & Undo.
Added: folder hierarchy, rule-based organise plan with preview, verified moves, activity journal and undo (empty folders created by a move remain).

## Version 3
Added: top navigation, white dot-grid theme, scan progress with time estimate, content reading (text, code, PDF, DOCX),
versions, similar text and project detection, rules, assistant (WebLLM, needs WebGPU; not browser-tested), basic PWA.
Not built: image, video and audio understanding, OCR, XLSX/PPTX text, embeddings and semantic search, Transformers.js,
model choice, saved chat history and index, AI-generated plans, rename/copy operations, charts beyond the storage bar.
Offline: reload once online first so the app files are cached.

## Version 4
Single workspace, search highlighting, editable default rules, Qwen 3.5 through WebLLM 0.2.89 (needs WebGPU; downloaded on first use, not bundled) and AI plan revision with approval.

## Version 5
One-screen workspace, automatic duplicate check and content reading, content-aware suggestions, knowledge graph, chat panel, notifications. Qwen 3.5 0.8B loads automatically (WebGPU). Extracted text is saved in this browser (IndexedDB).

## Version 9.1
UI: new design system (system type, quiet surfaces, short ease-out motion, press feedback, reduced-motion respected), no dot grid behind the header or navigation, redesigned Insights, Rules, Activity & Undo and Settings pages with empty states, and a guided tour that spotlights the real controls (arrow keys and Esc work).
Rules: upload CSV, Excel or JSON (drag and drop, replace or add), download a sample (CSV, Excel, JSON), export current rules, delete one rule or all with confirmation, per-row validation.
Files: every file is scanned and given a read state (read, name and type only, no text, too large, unreadable). Excel, PowerPoint, RTF and HTML are now read as well as text, code, PDF and Word. The model now reads every file that has text (it was capped at 60). Coverage is shown in Insights.
Memory security: text read from files is encrypted (AES-GCM, non-extractable key), passwords and card numbers are masked before storing, it expires after the retention you choose (default 1 day, or “Don’t keep”), is swept every 5 minutes, and is erased from memory and storage after 30 minutes of inactivity. “Forget everything now” and Disconnect also erase it. Limit: code running on this same page could still ask the browser to decrypt, so the Content-Security-Policy stays strict and no third-party script is allowed beyond the pinned libraries on cdn.jsdelivr.net.
Console errors such as `chrome-extension://invalid/`, `web_accessible_resources` and `antd.min.css ... default-src 'self'` come from another browser extension injecting into the page, not from OCD-PC. Test in an Incognito window with extensions off to confirm. The policy is intentionally not loosened to let those through.
Suggestions or bugs: girishpawar.connect@gmail.com

## Version 10
Images are read with on-device OCR (English; Tesseract is downloaded from cdn.jsdelivr.net on first use). HEIC and TIFF previews, ODT/ODS/ODP/EPUB reading, ZIP listing, stricter content matching, support link.
