# Album Builder – Frontend (Next.js PWA)

Web app for Album Generation Intelligence: admin template upload and verification, event and category selection, people and object registration, template selection, slot configuration, photo upload, rule-based fill, photo editing, colour review and export. See docs/ALBUM_GENERATION_INTELLIGENCE.md.

## Pages

1. **Auth** – Sign up, sign in, forgot password
2. **Event & Album Configuration** – Create/edit album (event type, orientation, bit depth, sheet count)
3. **Template Selection** – Choose a compatible template
4. **Background & Color** – Global background color (hex/RGB, presets)
5. **Face Registration** – Add identities and upload sample photos for face matching
6. **Slot Rules** – Per-slot rules (must include / must not include, min/max faces, pose, objects)
7. **Image Upload** – Direct-to-S3 upload with progress; register images; trigger “Generate album” (auto-fill)
8. **Dashboard** – In progress, completed (with PDF link, reopen), failed

## Run

```bash
npm install
npm run dev
```

Set `NEXT_PUBLIC_API_URL=http://localhost:8000/api/v1` if the API is elsewhere.

### If install fails (ECONNRESET / "next is not recognized")

1. Remove `node_modules` and lockfile, then reinstall:
   ```bash
   rmdir /s /q node_modules
   del package-lock.json
   npm install
   ```
2. If you're behind a proxy or on a flaky network, retry `npm install` or use a stable connection.
3. Scripts use `npx next` so the local Next.js is used once dependencies are installed.

## PWA

- `public/manifest.json` and theme color are set for installability.
- Add `icon-192.png` and `icon-512.png` in `public/` for full PWA icons.

## Tech

- Next.js 16, React 19, TypeScript, Tailwind CSS v4
- Fonts: Syne (headings), DM Sans (body)
