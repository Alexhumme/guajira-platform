// Admin auth: un admin solo puede acceder si sigue existiendo y está activo.
const pool = require('../config/db');

function deny(req, res) {
  // Limpiar la sesión si el admin ya no es válido.
  if (req.session && typeof req.session.destroy === 'function') {
    req.session.destroy(() => {});
  }
  return res.status(401).json({ message: 'No autenticado' });
}

async function requireAdmin(req, res, next) {
  try {
    const adminId = req.session && req.session.adminId;
    if (adminId === undefined || adminId === null || adminId === '') {
      return res.status(401).json({ message: 'No autenticado' });
    }

    // Revalidar contra la base de datos: no basta con tener sesión.
    const [rows] = await pool.query(
      'SELECT id_admin, active FROM admin WHERE id_admin = ? LIMIT 1',
      [adminId]
    );

    if (!rows.length) {
      return deny(req, res); // admin eliminado
    }
    if (!rows[0].active) {
      return deny(req, res); // admin inactivo
    }

    return next();
  } catch (err) {
    return next(err);
  }
}

/**
 * Public read-only access for community information; authenticated admins keep
 * the usual permissions. Any request that can change data still requires admin.
 */
async function requireAdminOrPublicRead(req, res, next) {
  if (req.method === 'GET' || req.method === 'HEAD') return next();
  return requireAdmin(req, res, next);
}

module.exports = { requireAdmin, requireAdminOrPublicRead };
