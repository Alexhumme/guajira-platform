require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');
const path = require('path');
const { uploadsRoot, syncSeedUploads, maxFileSize, jsonBodyLimit } = require('./utils/uploads');
const db = require('./config/db');
const session = require('express-session');
const MySQLStore = require('connect-mysql2')(session);
const app = express();
const PORT = process.env.PORT || 5000;

// Trust proxy (Hostinger usa reverse proxy/hcdn)
app.set('trust proxy', 1);

// Middlewares de seguridad
app.use(helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' }
}));

// Rate limiting
const limiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 500 // limit each IP to 500 requests per windowMs
});
app.use(limiter);

// CORS configuration
const allowedOrigins = (process.env.CORS_ORIGINS || '')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

// Debug: log de orígenes permitidos al arrancar (útil en producción)
console.log('[CORS] allowedOrigins:', allowedOrigins);

app.use(cors({
    origin: (origin, callback) => {
        // Permitir peticiones sin Origin (ej. herramientas de línea de comandos)
        if (!origin) return callback(null, true);

        if (allowedOrigins.includes(origin)) {
            // Reflejar el origen exacto (requerido cuando credentials: true)
            return callback(null, origin);
        }

        console.warn('[CORS] Origen rechazado:', origin);
        callback(new Error('Not allowed by CORS'));
    },
    credentials: true
}));

// Body parser middleware
// Los archivos suben en base64 dentro de JSON: el límite debe cubrir
// MAX_FILE_SIZE inflado ~4/3 (25MB -> ~35MB de payload).
app.use(express.json({ limit: jsonBodyLimit }));

// Valida el tamaño real de los archivos que viajan en base64 (fileData),
// sin importar el endpoint de subida.
app.use((req, res, next) => {
    const fileData = req.body && req.body.fileData;
    if (typeof fileData === 'string') {
        const comma = fileData.indexOf(',');
        const base64 = comma >= 0 ? fileData.slice(comma + 1) : fileData;
        const bytes = Math.floor((base64.length * 3) / 4);
        if (bytes > maxFileSize) {
            const limitMb = Math.round(maxFileSize / (1024 * 1024));
            return res.status(413).json({ message: `El archivo supera el límite de ${limitMb}MB` });
        }
    }
    next();
});
app.use(express.urlencoded({ extended: true }));

// Logging middleware
app.use(morgan('combined'));

async function testDatabaseConnection() {

    try {

        const connection = await db.getConnection();

        console.log('📦 Connected to MySQL');

        connection.release();

    } catch (error) {

        console.error('❌ MySQL connection error:', error);

    }

}

testDatabaseConnection();

// Session setup (MySQL store)

const isSecure = process.env.NODE_ENV === 'production' || process.env.SECURE_COOKIES === 'true';

app.use(session({
    key: 'comured.sid',
    secret: process.env.SESSION_SECRET || 'dev_secret_change_me',
    resave: false,
    saveUninitialized: false,
    store: new MySQLStore({
        table: 'sessions',
        secret: process.env.SESSION_SECRET || 'dev_secret_change_me',
        config: {
            host: process.env.DB_HOST || 'localhost',
            port: Number(process.env.DB_PORT || 3306),
            user: process.env.DB_USER || 'root',
            password: process.env.DB_PASSWORD || '',
            database: process.env.DB_NAME || 'comured'
        }
    }),
    cookie: {
        httpOnly: true,
        sameSite: 'none',           // obligatorio para fetch cross-origin con credentials
        secure: isSecure,           // true en HTTPS (producción)
        domain: process.env.COOKIE_DOMAIN || undefined, // ej: .appsennovaguajira.com
        maxAge: 1000 * 60 * 60 * 8
    }
}));

// Debug temporal de sesión
app.use((req, res, next) => {
  const oldEnd = res.end;
  res.end = function(chunk, encoding) {
    const sid = req.sessionID || '(no sessionID)';
    const adminId = req.session && req.session.adminId ? req.session.adminId : '(none)';
    const incomingCookie = req.headers.cookie ? req.headers.cookie.substring(0, 80) + '...' : '(none)';
    const setCookie = res.get('set-cookie') ? 'SI' : 'NO';
    console.log(`[SESSION-DEBUG] ${req.method} ${req.path} | sid: ${sid} | adminId: ${adminId} | incoming: ${incomingCookie} | set-cookie: ${setCookie}`);
    oldEnd.call(this, chunk, encoding);
  };
  next();
});

// Static assets
app.use('', require('./routes/health'));

app.use(express.static(path.join(__dirname, 'public', 'static')));

app.use('/admin', express.static(path.join(__dirname, 'public', 'admin', 'dist')));

app.use('/uploads', express.static(uploadsRoot));

// Routes
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'static', 'index.html'));
});


// Public web-client API (no authentication required)
app.use('/web-client', require('./routes/web/web-client-api'));
app.use('/web-client', require('./routes/web/posts'));
app.use('/web-client', require('./routes/web/municipios'));
app.use('/web-client', require('./routes/web/comunidades'));
app.use('/web-client', require('./routes/web/asociaciones'));
app.use('/web-client', require('./routes/web/productos'));
app.use('/web-client', require('./routes/web/rutas'));
app.use('/web-client', require('./routes/web/miembros.js'));

// Admin auth & core entities
app.use('/api/auth', require('./routes/admin/auth'));
app.use('/api/admins', require('./routes/admin/admins'));
app.use('/api/export', require('./routes/admin/export'));
app.use('/api/roles', require('./routes/admin/roles'));
app.use('/api/tipos-producto', require('./routes/admin/tipoProducto'));
app.use('/api/departamentos', require('./routes/admin/departamentos'));
app.use('/api/municipios', require('./routes/admin/municipios'));
app.use('/api/comunidades', require('./routes/admin/comunidades'));
app.use('/api/asociaciones', require('./routes/admin/asociaciones'));
app.use('/api/miembros', require('./routes/admin/miembro'));
app.use('/api/monitoring', require('./routes/admin/monitoring'));
app.use('/api/productos', require('./routes/admin/productos'));
app.use('/api/posts', require('./routes/admin/post'));
app.use('/api/rutas', require('./routes/admin/ruta'));
app.use('/api/categorias-turisticas', require('./routes/admin/categoriaTuristica'));

// Error handling middleware
app.use((err, req, res, next) => {
    if (err.type === 'entity.too.large' || err.status === 413 || err.statusCode === 413) {
        return res.status(413).json({ message: 'El archivo supera el límite de tamaño permitido' });
    }
    console.error(err.stack);
    res.status(500).json({
        message: 'Something went wrong!',
        error: process.env.NODE_ENV === 'production' ? {} : err.message
    });
});

// 404 handler
app.use((req, res) => {
    res.status(404).json({ message: 'Route not found' });
});

// Copia los archivos seed (versionados en git) al directorio persistente de
// uploads antes de empezar a servir.
syncSeedUploads();

app.listen(PORT, () => {
    console.log(`🚀 Server running on port ${PORT}`);
    console.log(`📱 Mobile app can connect to: http://localhost:${PORT}`);
    console.log(`💻 Web client can connect to: http://localhost:${PORT}`);
});

// Debug temporal de sesión
app.use((req, res, next) => {
    const oldEnd = res.end;
    res.end = function (chunk, encoding) {
        if (req.sessionID) {
            console.log('[SESSION-DEBUG]', req.method, req.path,
                '| sessionID:', req.sessionID,
                '| adminId:', req.session && req.session.adminId,
                '| cookie:', req.headers.cookie ? req.headers.cookie.substring(0, 60) + '...' : '(none)',
                '| set-cookie:', res.get('set-cookie') ? 'SI' : 'NO');
        }
        oldEnd.call(this, chunk, encoding);
    };
    next();
});