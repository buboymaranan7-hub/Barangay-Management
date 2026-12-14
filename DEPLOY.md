# Deploy Kalinga on Vercel + Turso

1. `npm.cmd install` (Windows PowerShell; use `npm install` elsewhere)
2. Install the Turso CLI and log in: `turso auth login`
3. Create the database in Singapore and import your current data:
   `turso db create kalinga --location sin --from-file data/barangay-lost-found.sqlite`
   (Use your newest local `data/*.sqlite` if you have run the app since this zip was made.)
4. Get the connection values:
   `turso db show kalinga --url`
   `turso db tokens create kalinga`
5. Create `.env` from `.env.example`, fill TURSO_DATABASE_URL, TURSO_AUTH_TOKEN, SESSION_SECRET,
   then upgrade the imported database to the latest tables: `npm run db:init`
6. Push to GitHub, import the repo in Vercel, add the same environment variables
   (TURSO_DATABASE_URL, TURSO_AUTH_TOKEN, SESSION_SECRET, ADMIN_*, APP_URL, SMTP_*).
7. In Vercel: Storage -> Create -> Blob, connect it to the project (adds BLOB_READ_WRITE_TOKEN), then redeploy.

Notes
- Uploads are limited to 4 MB (Vercel's request body limit is 4.5 MB).
- Ayuda ID photos are stored privately in the database, never as public files.
- `data/` is git-ignored so the database never goes to GitHub.
