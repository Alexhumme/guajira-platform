const express = require('express');
const pool = require('../../config/db');
const { requireAdminOrPublicRead } = require('../../middleware/auth');

const router = express.Router();
router.use(requireAdminOrPublicRead);

function getMaturityLevel(score) {
  if (score >= 8) return { label: 'Alto', color: '#16a34a' };
  if (score >= 5) return { label: 'Medio', color: '#f59e0b' };
  return { label: 'Bajo', color: '#dc2626' };
}

function buildIndicatorList(data) {
  return [
    { key: 'logo', label: 'Logo de comunidad', ok: Boolean(data.logo_dir && String(data.logo_dir).trim()) },
    { key: 'descripcion', label: 'Descripción', ok: Boolean(data.descripcion && String(data.descripcion).trim()) },
    { key: 'fotos', label: 'Fotos', ok: data.media_count > 0 },
    { key: 'lider_definido', label: 'Líder definido', ok: data.lider_count > 0 },
    { key: 'mas_de_10_miembros', label: 'Más de 10 miembros', ok: data.miembro_count > 10 },
    { key: 'contacto', label: 'Contacto', ok: Boolean(data.numero_contacto && String(data.numero_contacto).trim()) },
    { key: 'redes_sociales', label: 'Redes sociales', ok: data.redes_count > 0 },
    { key: 'hasta_3_posts', label: 'Hasta 3 posts', ok: data.posts_count > 0 && data.posts_count <= 3 },
    { key: 'hasta_3_productos', label: 'Hasta 3 productos', ok: data.productos_count > 0 && data.productos_count <= 3 },
    { key: 'hasta_1_ruta', label: 'Hasta 1 ruta', ok: data.rutas_count > 0 && data.rutas_count <= 1 },
  ];
}

/**
 * Ejecuta una consulta de forma segura. Si falla, devuelve [] y loguea el error.
 * No propaga el error para no romper todo el endpoint.
 */
async function safeQuery(pool, sql, params = [], label) {
  try {
    const [rows] = await pool.query(sql, params);
    return rows;
  } catch (err) {
    console.error(`[MONITORING:${label}] SQL ERROR:`, err.message);
    console.error(`[MONITORING:${label}] SQL:`, sql);
    return [];
  }
}

router.get('/comunidades', async (req, res, next) => {
  try {
    const [rows] = await pool.query(
      `SELECT
        c.id_comunidad,
        c.nombre,
        c.logo_dir,
        c.portada_dir,
        c.descripcion,
        c.numero_contacto,
        c.visibilidad,
        m.nombre AS municipio,
        d.nombre AS departamento,
        COALESCE(cm.media_count, 0) AS media_count,
        COALESCE(rc.redes_count, 0) AS redes_count,
        COALESCE(mi.miembro_count, 0) AS miembro_count,
        COALESCE(posts.posts_count, 0) AS posts_count,
        COALESCE(prods.productos_count, 0) AS productos_count,
        COALESCE(rutas.rutas_count, 0) AS rutas_count,
        COALESCE(lider.lider_count, 0) AS lider_count
      FROM comunidad c
      JOIN municipio m ON m.id_municipio = c.id_municipio
      JOIN departamento d ON d.id_departamento = m.id_departamento
      LEFT JOIN (SELECT id_comunidad, COUNT(*) AS media_count FROM comunidad_media GROUP BY id_comunidad) cm ON cm.id_comunidad = c.id_comunidad
      LEFT JOIN (SELECT id_comunidad, COUNT(*) AS redes_count FROM red_comunidad GROUP BY id_comunidad) rc ON rc.id_comunidad = c.id_comunidad
      LEFT JOIN (SELECT id_comunidad, COUNT(*) AS miembro_count FROM miembro GROUP BY id_comunidad) mi ON mi.id_comunidad = c.id_comunidad
      LEFT JOIN (
        SELECT mi.id_comunidad, COUNT(*) AS posts_count
        FROM post p
        JOIN miembro mi ON mi.id_miembro = p.id_miembro
        GROUP BY mi.id_comunidad
      ) posts ON posts.id_comunidad = c.id_comunidad
      LEFT JOIN (
        SELECT mi.id_comunidad, COUNT(*) AS productos_count
        FROM producto pr
        JOIN miembro mi ON mi.id_miembro = pr.id_miembro
        GROUP BY mi.id_comunidad
      ) prods ON prods.id_comunidad = c.id_comunidad
      LEFT JOIN (SELECT id_comunidad, COUNT(*) AS rutas_count FROM ruta GROUP BY id_comunidad) rutas ON rutas.id_comunidad = c.id_comunidad
      LEFT JOIN (
        SELECT mi.id_comunidad, COUNT(*) AS lider_count
        FROM miembro mi
        JOIN rol r ON r.id_rol = mi.rol_id
        WHERE LOWER(r.nombre) LIKE '%lider%'
        GROUP BY mi.id_comunidad
      ) lider ON lider.id_comunidad = c.id_comunidad
      ORDER BY c.nombre ASC`
    );

    const result = rows.map((row) => {
      const indicators = buildIndicatorList(row);
      const score = indicators.reduce((sum, item) => sum + (item.ok ? 1 : 0), 0);
      return {
        ...row,
        maturity_score: score,
        maturity_level: getMaturityLevel(score),
        indicators: indicators.map(({ key, label, ok }) => ({ key, label, ok })),
      };
    });

    res.json(result);
  } catch (err) {
    console.error('[MONITORING:list] ERROR:', err.message);
    next(err);
  }
});

router.get('/comunidades/:id', async (req, res, next) => {
  const startTime = Date.now();
  try {
    const id = req.params.id;

    // 1. Comunidad base
    const [rows] = await pool.query(
      `SELECT
        c.id_comunidad,
        c.nombre,
        c.id_municipio,
        c.logo_dir,
        c.portada_dir,
        c.descripcion,
        c.numero_contacto,
        c.visibilidad,
        c.direccion,
        c.coordenadas,
        c.fecha_fundacion,
        c.fecha_registro,
        m.nombre AS municipio,
        d.nombre AS departamento
      FROM comunidad c
      JOIN municipio m ON m.id_municipio = c.id_municipio
      JOIN departamento d ON d.id_departamento = m.id_departamento
      WHERE c.id_comunidad = ?`,
      [id]
    );

    if (!rows.length) {
      return res.status(404).json({ message: 'Comunidad no encontrada' });
    }

    // 2. Género
    const [genderRows] = await pool.query(
      `SELECT
        COUNT(*) AS miembro_count,
        SUM(CASE WHEN LOWER(TRIM(genero)) = 'masculino' THEN 1 ELSE 0 END) AS masculino_count,
        SUM(CASE WHEN LOWER(TRIM(genero)) = 'femenino' THEN 1 ELSE 0 END) AS femenino_count,
        SUM(CASE WHEN genero IS NULL OR TRIM(genero) = '' THEN 1 ELSE 0 END) AS sin_genero_count,
        SUM(CASE WHEN genero IS NOT NULL AND TRIM(genero) != '' AND LOWER(TRIM(genero)) NOT IN ('masculino', 'femenino') THEN 1 ELSE 0 END) AS otros_count
      FROM miembro
      WHERE id_comunidad = ?`,
      [id]
    );

    const genderRow = genderRows[0] || {
      miembro_count: 0,
      masculino_count: 0,
      femenino_count: 0,
      sin_genero_count: 0,
      otros_count: 0,
    };

    // 3. Conteo general (subconsultas correlacionadas: evita el producto cartesiano
    //    que inflaba los contadores al cruzar miembro x post x producto)
    const [countsRows] = await pool.query(
      `SELECT
        (SELECT COUNT(*) FROM comunidad_media cm WHERE cm.id_comunidad = c.id_comunidad) AS media_count,
        (SELECT COUNT(*) FROM red_comunidad rc WHERE rc.id_comunidad = c.id_comunidad) AS redes_count,
        (SELECT COUNT(*) FROM post p JOIN miembro me ON me.id_miembro = p.id_miembro WHERE me.id_comunidad = c.id_comunidad) AS posts_count,
        (SELECT COUNT(*) FROM producto pr JOIN miembro me ON me.id_miembro = pr.id_miembro WHERE me.id_comunidad = c.id_comunidad) AS productos_count,
        (SELECT COUNT(*) FROM ruta rta WHERE rta.id_comunidad = c.id_comunidad) AS rutas_count,
        (SELECT COUNT(*) FROM miembro me JOIN rol rr ON rr.id_rol = me.rol_id WHERE me.id_comunidad = c.id_comunidad AND LOWER(rr.nombre) LIKE '%lider%') AS lider_count
      FROM comunidad c
      WHERE c.id_comunidad = ?`,
      [id]
    );

    const counts = countsRows[0] || {
      media_count: 0,
      redes_count: 0,
      posts_count: 0,
      productos_count: 0,
      rutas_count: 0,
      lider_count: 0,
    };

    // 4. Media
    const mediaRows = await safeQuery(
      pool,
      `SELECT id_comunidad_media, media_dir, \`index\` FROM comunidad_media WHERE id_comunidad = ? ORDER BY \`index\` ASC`,
      [id],
      'media'
    );

    // 5. Posts
    const posts = await safeQuery(
      pool,
      `SELECT
        p.id_post,
        p.descripcion,
        p.likes,
        p.fecha_registro,
        m.nombres AS miembro_nombre
      FROM post p
      JOIN miembro m ON m.id_miembro = p.id_miembro
      WHERE m.id_comunidad = ?
      ORDER BY p.fecha_registro DESC
      LIMIT 3`,
      [id],
      'posts'
    );

    // 6. Productos
    const productos = await safeQuery(
      pool,
      `SELECT
        pr.id_producto,
        pr.nombre,
        pr.precio,
        pr.descripcion,
        pr.visibilidad,
        m.nombres AS miembro_nombre
      FROM producto pr
      JOIN miembro m ON m.id_miembro = pr.id_miembro
      WHERE m.id_comunidad = ?
      ORDER BY pr.fecha_registro DESC
      LIMIT 3`,
      [id],
      'productos'
    );

    // 7. Rutas
    const rutas = await safeQuery(
      pool,
      `SELECT
        id_ruta,
        nombre,
        descripcion,
        duracion,
        distancia,
        dificultad,
        tipo_experiencia,
        portada_dir,
        visibilidad,
        fecha_registro
      FROM ruta
      WHERE id_comunidad = ?
      ORDER BY fecha_registro DESC
      LIMIT 3`,
      [id],
      'rutas'
    );

    // 8. Redes
    const redes = await safeQuery(
      pool,
      `SELECT
        id_red_comunidad,
        red_social,
        usuario,
        link
      FROM red_comunidad
      WHERE id_comunidad = ?
      ORDER BY red_social ASC
      LIMIT 3`,
      [id],
      'redes'
    );

    // 8.1 Asociaciones a las que pertenece la comunidad
    const asociaciones = await safeQuery(
      pool,
      `SELECT a.id_asociacion, a.nombre, a.acronimo
      FROM asociacion_comunidad ac
      JOIN asociacion a ON a.id_asociacion = ac.id_asociacion
      WHERE ac.id_comunidad = ?
      ORDER BY a.nombre ASC`,
      [id],
      'asociaciones'
    );

    // 9. Miembros (todos, con indicador de líder)
    const miembros = await safeQuery(
      pool,
      `SELECT
        m.id_miembro,
        m.nombres,
        m.numero_contacto,
        m.email_contacto,
        m.cedula,
        m.status,
        r.nombre AS rol_nombre,
        CASE WHEN LOWER(r.nombre) LIKE '%lider%' THEN 1 ELSE 0 END AS es_lider
      FROM miembro m
      JOIN rol r ON r.id_rol = m.rol_id
      WHERE m.id_comunidad = ?
      ORDER BY es_lider DESC, m.nombres ASC`,
      [id],
      'miembros'
    );

    const context = {
      ...rows[0],
      ...genderRow,
      ...counts,
      lider_count: Number(counts.lider_count) || 0,
    };

    const indicators = buildIndicatorList(context);
    const score = indicators.reduce((sum, item) => sum + (item.ok ? 1 : 0), 0);
    const maturity = {
      score,
      maxScore: indicators.length,
      level: getMaturityLevel(score),
      indicators: indicators.map(({ key, label, ok }) => ({ key, label, ok })),
    };

    console.log(`[MONITORING:detail] Comunidad ${id} procesada en ${Date.now() - startTime}ms`);

    res.json({
      profile: context,
      media: mediaRows,
      posts: posts.map((p) => ({
        id: p.id_post,
        descripcion: p.descripcion,
        likes: Number(p.likes) || 0,
        fecha: p.fecha_registro,
        miembro: p.miembro_nombre,
      })),
      productos: productos.map((p) => ({
        id: p.id_producto,
        nombre: p.nombre,
        precio: Number(p.precio) || 0,
        descripcion: p.descripcion,
        miembro: p.miembro_nombre,
      })),
      rutas: rutas.map((r) => ({
        id: r.id_ruta,
        nombre: r.nombre,
        descripcion: r.descripcion,
        duracion: r.duracion,
        distancia: r.distancia,
        dificultad: r.dificultad,
        tipo_experiencia: r.tipo_experiencia,
        portada: r.portada_dir,
      })),
      redes: redes.map((r) => ({
        id: r.id_red_comunidad,
        red_social: r.red_social,
        usuario: r.usuario,
        link: r.link,
      })),
      asociaciones: asociaciones.map((a) => ({
        id: a.id_asociacion,
        nombre: a.nombre,
        acronimo: a.acronimo,
      })),
      miembros: miembros.map((m) => ({
        id: m.id_miembro,
        nombre: m.nombres,
        cedula: m.cedula,
        contacto: m.numero_contacto,
        correo: m.email_contacto,
        rol: m.rol_nombre,
        estado: m.status,
        es_lider: Boolean(m.es_lider),
      })),
      gender: {
        masculino: Number(genderRow.masculino_count) || 0,
        femenino: Number(genderRow.femenino_count) || 0,
        otros: Number(genderRow.otros_count) || 0,
        sin_genero: Number(genderRow.sin_genero_count) || 0,
        total: Number(genderRow.miembro_count) || 0,
      },
      counts: {
        miembros: Number(genderRow.miembro_count) || 0,
        fotos: Number(counts.media_count) || 0,
        redes: Number(counts.redes_count) || 0,
        posts: Number(counts.posts_count) || 0,
        productos: Number(counts.productos_count) || 0,
        rutas: Number(counts.rutas_count) || 0,
      },
      maturity,
    });
  } catch (err) {
    console.error(`[MONITORING:detail:${req.params.id}] FATAL:`, err.message);
    console.error('[MONITORING:detail] Stack:', err.stack);
    res.status(500).json({
      message: 'Error interno del servidor al cargar detalle de comunidad',
      error: process.env.NODE_ENV === 'production' ? err.message : String(err),
    });
  }
});

module.exports = router;
