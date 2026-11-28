-- =========================================================
-- VIBRA · Base de datos MySQL
-- Plataforma para organizar eventos: clientes piden servicios
-- (sonido, DJ, luces...), el admin envía una propuesta y el
-- cliente la acepta.
-- Ejecuta este archivo completo en MySQL Workbench.
-- =========================================================

CREATE DATABASE IF NOT EXISTS vibra;
USE vibra;

-- Cuentas para entrar (admin y clientes)
CREATE TABLE IF NOT EXISTS usuarios (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nombre VARCHAR(100) NOT NULL,
    apellidos VARCHAR(100) NOT NULL DEFAULT '',
    email VARCHAR(150) NOT NULL UNIQUE,
    telefono VARCHAR(30) NOT NULL DEFAULT '',
    password VARCHAR(255) NOT NULL,
    rol VARCHAR(20) NOT NULL DEFAULT 'cliente'
);

-- Ficha de cada cliente (se crea al registrarse o al crear un evento)
CREATE TABLE IF NOT EXISTS clientes (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nombre VARCHAR(150) NOT NULL,
    email VARCHAR(150) NOT NULL UNIQUE,
    telefono VARCHAR(30) NOT NULL DEFAULT '',
    ciudad VARCHAR(100) NOT NULL DEFAULT '',
    creado DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Catálogo de servicios que ofrece Vibra
CREATE TABLE IF NOT EXISTS servicios (
    id VARCHAR(30) PRIMARY KEY,
    nombre VARCHAR(100) NOT NULL,
    descripcion VARCHAR(255) NOT NULL,
    precio_base DECIMAL(10,2) NOT NULL
);

-- Solicitudes de eventos (el id empieza en 1001 → EV-1001)
CREATE TABLE IF NOT EXISTS solicitudes (
    id INT AUTO_INCREMENT PRIMARY KEY,
    cliente_id INT NOT NULL,
    origen VARCHAR(10) NOT NULL DEFAULT 'web',
    tipo VARCHAR(50) NOT NULL,
    fecha DATE NOT NULL,
    invitados VARCHAR(30) NOT NULL,
    ciudad VARCHAR(100) NOT NULL,
    espacio VARCHAR(30) NOT NULL,
    notas TEXT,
    precio DECIMAL(10,2) NOT NULL DEFAULT 0,
    estado VARCHAR(20) NOT NULL DEFAULT 'nueva',
    cobro VARCHAR(20) NOT NULL DEFAULT 'pendiente',
    creada DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (cliente_id) REFERENCES clientes(id)
) AUTO_INCREMENT = 1001;

-- Qué servicios pidió cada solicitud (y el detalle: equipos, cantidades...)
CREATE TABLE IF NOT EXISTS solicitud_servicios (
    solicitud_id INT NOT NULL,
    servicio_id VARCHAR(30) NOT NULL,
    detalle VARCHAR(255) NOT NULL DEFAULT '',
    PRIMARY KEY (solicitud_id, servicio_id),
    FOREIGN KEY (solicitud_id) REFERENCES solicitudes(id) ON DELETE CASCADE,
    FOREIGN KEY (servicio_id) REFERENCES servicios(id)
);

-- Presupuesto que el admin envía (una por solicitud)
CREATE TABLE IF NOT EXISTS propuestas (
    id INT AUTO_INCREMENT PRIMARY KEY,
    solicitud_id INT NOT NULL UNIQUE,
    mensaje TEXT,
    estado VARCHAR(20) NOT NULL DEFAULT 'borrador',
    subtotal DECIMAL(10,2) NOT NULL DEFAULT 0,
    iva DECIMAL(10,2) NOT NULL DEFAULT 0,
    total DECIMAL(10,2) NOT NULL DEFAULT 0,
    FOREIGN KEY (solicitud_id) REFERENCES solicitudes(id) ON DELETE CASCADE
);

-- Líneas del presupuesto
CREATE TABLE IF NOT EXISTS propuesta_conceptos (
    id INT AUTO_INCREMENT PRIMARY KEY,
    propuesta_id INT NOT NULL,
    nombre VARCHAR(100) NOT NULL,
    detalle VARCHAR(255) NOT NULL DEFAULT '',
    precio DECIMAL(10,2) NOT NULL,
    FOREIGN KEY (propuesta_id) REFERENCES propuestas(id) ON DELETE CASCADE
);

-- Chat entre el cliente y el admin
CREATE TABLE IF NOT EXISTS mensajes (
    id INT AUTO_INCREMENT PRIMARY KEY,
    solicitud_id INT NOT NULL,
    autor VARCHAR(10) NOT NULL,
    texto TEXT NOT NULL,
    fecha DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (solicitud_id) REFERENCES solicitudes(id) ON DELETE CASCADE
);

-- Servicios del catálogo
INSERT IGNORE INTO servicios (id, nombre, descripcion, precio_base) VALUES
('sonido', 'Sonido profesional', 'Equipos de alta fidelidad adaptados a tu espacio.', 650),
('dj', 'DJ & animación', 'Música, energía y animadores que conectan con todos.', 720),
('iluminacion', 'Iluminación', 'Diseño lumínico que transforma cualquier ambiente.', 480),
('efectos', 'Efectos especiales', 'Humo, confeti, chispas frías y momentos inesperados.', 300),
('musica', 'Música en directo', 'Artistas y bandas para emocionar a tus invitados.', 900),
('medida', 'Algo a medida', 'Cuéntanos tu idea y diseñaremos una experiencia única.', 400);

-- La cuenta admin (admin@gmail.com / admin123) la crea la API sola
-- la primera vez que arranca, con la clave cifrada con bcrypt.
