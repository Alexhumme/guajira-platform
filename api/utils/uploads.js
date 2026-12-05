/*
 * Directorio de archivos subidos (imágenes/videos) y límites de tamaño.
 *
 * En Hostinger la app corre desde hbuilds/versions/<uuid>/nodejs, un directorio
 * efímero que se recrea en cada despliegue: si los archivos se guardan ahí,
 * desaparecen al volver a desplegar. UPLOAD_PATH (hbuilds/config/.env) apunta a
 * un directorio persistente fuera de las versiones; sin esa variable se usa
 * public/uploads (entorno local / archivos versionados en git).
 */
const fs = require('fs');
const path = require('path');

const seedDir = path.join(__dirname, '..', 'public', 'uploads');

// UPLOAD_PATH: ruta absoluta en producción (fuera de hbuilds/versions, que se
// recrea en cada despliegue). Las rutas relativas se resuelven contra
// api/public, así './uploads' equivale a la ubicación por defecto.
const uploadsRoot = process.env.UPLOAD_PATH
  ? path.resolve(path.join(__dirname, '..', 'public'), process.env.UPLOAD_PATH)
  : seedDir;

// Convierte algo como '25MB' / '512kb' / '10485760' a bytes.
function parseSize(value) {
  const match = /^(\d+(?:\.\d+)?)\s*([kKmMgG])?[bB]?$/.exec(String(value || '').trim());
  if (!match) return 10 * 1024 * 1024;
  const units = { '': 1, k: 1024, m: 1024 ** 2, g: 1024 ** 3 };
  return Math.round(Number(match[1]) * units[(match[2] || '').toLowerCase()]);
}

// Límite individual por archivo (MAX_FILE_SIZE, p. ej. 25MB).
const maxFileSize = parseSize(process.env.MAX_FILE_SIZE);

// Límite del body JSON: los archivos viajan en base64 (infla ~4/3).
const jsonBodyLimit = Math.ceil((maxFileSize * 4) / 3) + 1024 * 1024;

// Carpeta de una categoría (comunidades, posts, miembros, ...), creada bajo demanda.
function uploadsDir(category) {
  const dir = path.join(uploadsRoot, category);
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

// Copia al directorio persistente los archivos versionados en git (seed) que
// aún no existan, para que logos, iconos e imágenes publicadas sigan
// disponibles tras un despliegue.
function syncSeedUploads() {
  if (uploadsRoot === seedDir) return;
  try {
    fs.mkdirSync(uploadsRoot, { recursive: true });
    fs.cpSync(seedDir, uploadsRoot, { recursive: true, force: false, errorOnExist: false });
  } catch (err) {
    console.error('No se pudieron sincronizar los archivos seed de uploads:', err.message);
  }
}

module.exports = { uploadsRoot, uploadsDir, syncSeedUploads, maxFileSize, jsonBodyLimit };
