-- Agrega datos de perfil al administrador (correo, nombres, apellidos, telefono).
-- `correo` habilita recuperación de contraseña por correo (aún no implementada) y perfil futuro.
-- Nota: MySQL 8 no soporta `ADD COLUMN IF NOT EXISTS`; ejecutar una sola vez sobre una tabla `admin` existente.
ALTER TABLE admin
  ADD COLUMN correo VARCHAR(255) NULL,
  ADD COLUMN nombres VARCHAR(150) NULL,
  ADD COLUMN apellidos VARCHAR(150) NULL,
  ADD COLUMN telefono VARCHAR(50) NULL;
