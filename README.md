# OCD-PC

**Tidy your computer folders without handing your files to anyone.**

OCD-PC is a browser app that scans a folder you choose, works out what is in it, finds duplicates and suggests where each file belongs. Nothing moves until you approve it. There is no account and no app server, and your files are not uploaded.

## Inspiration

Downloads folders fill up with `final_v2.docx`, screenshots and receipts nobody can find again. Sorting them by hand is tedious, and uploading private files to an online service to do it feels wrong. OCD-PC does the sorting on your own machine and leaves the decisions to you.

## How it works

1. **Select a folder.** The app scans it, including subfolders.
2. **It reads the files.** Text is pulled from documents and code, and from images using OCR.
3. **It finds duplicates** by comparing SHA-256 fingerprints.
4. **It suggests a place** for each file, using your rules, the file name, its contents and its type.
5. **You review and apply.** Each file is copied, verified, and only then removed from its old location. You can undo moves.

## Features

- **Organising:** folder preview, editable rules, and rule import and export (CSV, Excel, JSON)
- **Reading:** PDF, Word, Excel, PowerPoint, OpenDocument, EPUB, RTF, text, code and images (English OCR)
- **Previews:** images (including HEIC and TIFF), video, audio, PDF, ZIP contents and document text
- **Duplicates and versions:** identical files, likely versions and similar text
- **Exploring:** search by name or content, storage insights and a knowledge graph
- **Assistant:** ask about your files or adjust the plan, using a model that runs in your browser
- **Comfort:** light and dark themes, guided tour, activity log

## Why OCD-PC

- **Private:** files are processed on your device.
- **Safe:** nothing is overwritten, and deleted duplicates go to an `OCD Trash` folder.
- **In your control:** suggestions wait for approval, and folders you named yourself are left alone.
- **Simple:** plain HTML, CSS and JavaScript with no build step.

## Privacy

Libraries, OCR data and AI models are downloaded from public hosts such as jsDelivr and Hugging Face. Your file contents are not sent to them.

Text read from files is saved in your browser, encrypted, with passwords and card numbers masked. It expires after one day by default, and you can change this or choose to keep nothing.

## Requirements

| Need | Details |
|---|---|
| Organising files | Chrome or Edge on a computer |
| Other browsers | Read-only: browse and search, no moving |
| AI assistant | WebGPU. The model is a large first-time download |

## Run locally

```bash
python3 -m http.server 8000
```

Then open <http://localhost:8000>. Opening `index.html` directly will not work.

## Deploy with GitHub Pages

1. Create a repository and upload the **contents** of the project folder, so `index.html` is at the top level.
2. Go to **Settings → Pages**.
3. Under **Build and deployment**, choose **Deploy from a branch**, then `main` and `/ (root)`.
4. Your app appears at `https://<username>.github.io/<repository>/` after a few minutes.

## Limits

- Video and audio are sorted by name and type only.
- Old `.doc`, `.xls` and `.ppt` files are not read.
- Files over 20 MB are not read, apart from plain text types. Files over 500 MB are not moved or checked for duplicates.
- Try it on a copy of a folder first.

## Support

- [Buy me a coffee](https://buymeacoffee.com/girishpawam)
- Bugs and ideas: girishpawar.connect@gmail.com
