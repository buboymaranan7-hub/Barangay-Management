// File storage.
//  - Public files (lost/found photos, announcement images, group images/documents):
//    Vercel Blob when BLOB_READ_WRITE_TOKEN is set, otherwise public/uploads/ on a local machine.
//  - Private files (ID photos for Ayuda verification): stored inside the database (private_files table)
//    and only ever served through the staff-only endpoint, never via a public URL.
const path = require("path");
const fs = require("fs");
const crypto = require("crypto");
const db = require("./db");

const EXT_BY_MIME = {
  "image/jpeg": ".jpg",
  "image/jpg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
  "application/pdf": ".pdf",
  "application/msword": ".doc",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": ".docx"
};

function httpError(status, message) {
  const err = new Error(message);
  err.status = status;
  return err;
}

function makeName(file) {
  const ext = EXT_BY_MIME[file.mimetype] || path.extname(file.originalname || "").toLowerCase() || ".jpg";
  return `${Date.now()}-${crypto.randomBytes(8).toString("hex")}${ext}`;
}

async function uploadPublic(file) {
  if (!file) return null;
  const name = makeName(file);
  if (process.env.BLOB_READ_WRITE_TOKEN) {
    const { put } = require("@vercel/blob");
    const blob = await put(`uploads/${name}`, file.buffer, {
      access: "public",
      contentType: file.mimetype
    });
    return blob.url;
  }
  if (process.env.VERCEL) {
    throw httpError(500, "File uploads are not configured. Add a Vercel Blob store to this project.");
  }
  const dir = path.join(__dirname, "public", "uploads");
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, name), file.buffer);
  return `/uploads/${name}`;
}

async function savePrivateFile(file) {
  const name = makeName(file);
  await db
    .prepare("INSERT INTO private_files (name, mime, data) VALUES (?, ?, ?)")
    .run(name, file.mimetype || "application/octet-stream", file.buffer);
  return name;
}

async function readPrivateFile(name) {
  const row = await db.prepare("SELECT mime, data FROM private_files WHERE name = ?").get(String(name || ""));
  return row ? { mime: row.mime, data: Buffer.from(row.data) } : null;
}

async function deletePrivateFile(name) {
  if (!name) return;
  await db.prepare("DELETE FROM private_files WHERE name = ?").run(String(name));
}

module.exports = { uploadPublic, savePrivateFile, readPrivateFile, deletePrivateFile };
