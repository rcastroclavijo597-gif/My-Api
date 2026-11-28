-- Borra la base vibra si ya existía (por si ejecutaste una versión anterior) y la crea de nuevo
DROP DATABASE IF EXISTS vibra;
CREATE DATABASE vibra;
USE vibra;

CREATE TABLE eventos (
    id INT AUTO_INCREMENT PRIMARY KEY,
    cliente VARCHAR(100) NOT NULL,
    tipo VARCHAR(50) NOT NULL,
    fecha DATE NOT NULL,
    ciudad VARCHAR(100) NOT NULL,
    invitados INT NOT NULL DEFAULT 0,
    precio DECIMAL(10,2) NOT NULL DEFAULT 0,
    estado VARCHAR(20) NOT NULL DEFAULT 'nueva'
);

CREATE TABLE usuarios (
    id INT AUTO_INCREMENT PRIMARY KEY,
    email VARCHAR(100) NOT NULL UNIQUE,
    password VARCHAR(100) NOT NULL,
    rol VARCHAR(20) NOT NULL DEFAULT 'usuario'
);

INSERT INTO eventos (cliente, tipo, fecha, ciudad, invitados, precio, estado)
VALUES ('Ana Gómez', 'Boda', '2026-12-19', 'Medellín', 150, 2807.20, 'confirmada'),
       ('Carlos Ruiz', 'Evento corporativo', '2027-01-15', 'Bogotá', 80, 1500, 'nueva');

-- La cuenta admin (admin@gmail.com / admin123) la crea la API sola al arrancar
