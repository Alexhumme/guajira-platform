const express = require('express');
const bcrypt = require('bcryptjs');
const pool = require('../../config/db');
const { requireAdmin } = require('../../middleware/auth');

const router = express.Router();
router.use(requireAdmin);

router.get('/', async (req, res, next) => {
  try {
    const [rows] = await pool.query(
      'SELECT id_admin, username, active, correo, nombres, apellidos, telefono, created_at, updated_at FROM admin ORDER BY id_admin'
    );
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

router.post('/', async (req, res, next) => {
  try {
    const { username, password, active = true, correo = null, nombres = null, apellidos = null, telefono = null } = req.body || {};
    if (!username || !password) {
      return res.status(400).json({ message: 'Usuario y contrasena son requeridos' });
    }
    const passwordHash = await bcrypt.hash(password, 10);
    const [result] = await pool.query(
      'INSERT INTO admin (username, password_hash, active, correo, nombres, apellidos, telefono, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, NOW(), NOW())',
      [username, passwordHash, active ? 1 : 0, correo, nombres, apellidos, telefono]
    );
    res.status(201).json({ id_admin: result.insertId, username, active: Boolean(active), correo, nombres, apellidos, telefono });
  } catch (err) {
    next(err);
  }
});

router.put('/:id', async (req, res, next) => {
  try {
    const { username, password, active = true, correo = null, nombres = null, apellidos = null, telefono = null } = req.body || {};
    if (!username) {
      return res.status(400).json({ message: 'Usuario es requerido' });
    }
    let query;
    let params;

    if (password) {
      const passwordHash = await bcrypt.hash(password, 10);
      query = 'UPDATE admin SET username = ?, password_hash = ?, active = ?, correo = ?, nombres = ?, apellidos = ?, telefono = ?, updated_at = NOW() WHERE id_admin = ?';
      params = [username, passwordHash, active ? 1 : 0, correo, nombres, apellidos, telefono, req.params.id];
    } else {
      query = 'UPDATE admin SET username = ?, active = ?, correo = ?, nombres = ?, apellidos = ?, telefono = ?, updated_at = NOW() WHERE id_admin = ?';
      params = [username, active ? 1 : 0, correo, nombres, apellidos, telefono, req.params.id];
    }

    const [result] = await pool.query(query, params);
    if (!result.affectedRows) return res.status(404).json({ message: 'No encontrado' });

    // Si se desactiva, invalidar sesiones: no puede seguir accediendo a endpoints admin.
    if (!active) await invalidateAdminSessions(req.params.id);

    res.json({ id_admin: Number(req.params.id), username, active: Boolean(active), correo, nombres, apellidos, telefono });
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', async (req, res, next) => {
  try {
    const id = req.params.id;

    // No permitir eliminar si quedaría sin ningún administrador.
    const [countRows] = await pool.query('SELECT COUNT(*) AS total FROM admin');
    if (Number(countRows[0].total) <= 1) {
      return res.status(400).json({ message: 'No se puede eliminar el ultimo administrador' });
    }

    const [result] = await pool.query('DELETE FROM admin WHERE id_admin = ?', [id]);
    if (!result.affectedRows) return res.status(404).json({ message: 'No encontrado' });

    // Invalidar sesiones activas de ese admin: no puede seguir accediendo a endpoints admin.
    await invalidateAdminSessions(id);

    res.json({ message: 'Eliminado' });
  } catch (err) {
    next(err);
  }
});

/** Borra las sesiones guardadas para un admin (connect-mysql2 store). */
async function invalidateAdminSessions(adminId) {
  const id = String(adminId);
  // `session` es un JSON string; adminId puede venir como número.
  await pool.query(
    `DELETE FROM sessions WHERE JSON_EXTRACT(session, '$.adminId') = ? OR JSON_EXTRACT(session, '$.adminId') = ?`,
    [id, adminId]
  );
  // Asegurar también limpieza por búsqueda de texto por si el JSON varía.
  await pool.query(`DELETE FROM sessions WHERE session LIKE ?`, [`%"adminId":${id},%`]).catch(() => {});
  await pool.query(`DELETE FROM sessions WHERE session LIKE ?`, [`%"adminId":${id}}%`]).catch(() => {});
  await pool.query(`DELETE FROM sessions WHERE session LIKE ?`, [`%"adminId":"${id}"%`]).catch(() => {});
}

module.exports = router;
