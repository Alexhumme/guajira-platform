const express = require('express');
const bcrypt = require('bcryptjs');
const pool = require('../../config/db');
const { requireAdmin } = require('../../middleware/auth');

const router = express.Router();

function setSessionCookie(req, res, name = 'comured.sid') {
  const secure = process.env.NODE_ENV === 'production' || process.env.SECURE_COOKIES === 'true';
  const cookieOpts = [
    `${name}=${req.sessionID}`,
    'Path=/',
    'HttpOnly',
    'SameSite=None',
    secure ? 'Secure' : '',
    'Max-Age=' + (1000 * 60 * 60 * 8),
    process.env.COOKIE_DOMAIN ? 'Domain=' + process.env.COOKIE_DOMAIN : '',
  ].filter(Boolean).join('; ');
  res.set('Set-Cookie', cookieOpts);
}

router.post('/login', async (req, res, next) => {
  try {
    const { username, password } = req.body || {};
    if (!username || !password) {
      return res.status(400).json({ message: 'Usuario y contrasena requeridos' });
    }

    // Solo admins EXISTENTES y activos. Nunca se auto-crea ni se re-sincroniza una cuenta al hacer login.
    const [rows] = await pool.query('SELECT id_admin, username, password_hash, active FROM admin WHERE username = ? LIMIT 1', [username]);
    if (!rows.length) {
      return res.status(401).json({ message: 'Credenciales invalidas' });
    }

    const admin = rows[0];
    if (!admin.active) {
      return res.status(403).json({ message: 'Usuario inactivo' });
    }

    const ok = await bcrypt.compare(String(password), admin.password_hash);
    if (!ok) {
      return res.status(401).json({ message: 'Credenciales invalidas' });
    }

    req.session.adminId = admin.id_admin;
    req.session.username = admin.username;
    setSessionCookie(req, res);

    return res.json({ message: 'Login ok', id_admin: admin.id_admin, username: admin.username });
  } catch (err) {
    return next(err);
  }
});

router.post('/logout', (req, res) => {
  if (!req.session) return res.json({ message: 'Logout ok' });
  req.session.destroy(() => {
    res.json({ message: 'Logout ok' });
  });
});

router.get('/me', requireAdmin, (req, res) => {
  return res.json({ id_admin: req.session.adminId, username: req.session.username });
});

/**
 * Bootstrap inicial: crea el primer administrador SOLO si no existe ninguno.
 * No se puede usar para re-crear un admin borrado ni para resetear contraseñas.
 */
async function bootstrapAdmin(req, res, next) {
  try {
    const bootstrapUser = process.env.ADMIN_BOOTSTRAP_USER;
    const bootstrapPass = process.env.ADMIN_BOOTSTRAP_PASSWORD;
    if (!bootstrapUser || !bootstrapPass) {
      return res.status(400).json({ message: 'Bootstrap no configurado' });
    }

    const [countRows] = await pool.query('SELECT COUNT(*) AS total FROM admin');
    if (Number(countRows[0].total) > 0) {
      // Ya hay administradores: bootstrap cerrado permanentemente.
      return res.status(403).json({ message: 'Bootstrap no disponible: ya existe un administrador' });
    }

    const passwordHash = await bcrypt.hash(bootstrapPass, 10);
    await pool.query(
      'INSERT INTO admin (username, password_hash, active, created_at, updated_at) VALUES (?, ?, 1, NOW(), NOW())',
      [bootstrapUser, passwordHash]
    );

    return res.json({ message: 'Admin creado' });
  } catch (err) {
    return next(err);
  }
}

router.route('/bootstrap')
  .get(bootstrapAdmin)
  .post(bootstrapAdmin);

module.exports = router;
