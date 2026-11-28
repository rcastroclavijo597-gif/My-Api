import { Router } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { db, asegurarCliente } from "../db.js";
import { validarRegistro } from "../validaciones.js";
import { verificarToken } from "../middlewares/auth.middleware.js";

export const authRouter = Router();

// POST /registro - crea una cuenta de cliente (clave en hash) y su ficha de cliente
authRouter.post("/registro", async (req, res) => {
  try {
    const { nombre, apellidos = "", email, telefono, password } = req.body ?? {};
    const error = validarRegistro({ nombre, email, telefono, password });
    if (error) {
      return res.status(400).json({ error });
    }

    const hash = await bcrypt.hash(password, 10);
    await db.query(
      "INSERT INTO usuarios (nombre, apellidos, email, telefono, password) VALUES (?, ?, ?, ?, ?)",
      [nombre.trim(), apellidos.trim(), email.trim().toLowerCase(), telefono.trim(), hash]
    );
    await asegurarCliente({
      nombre: `${nombre.trim()} ${apellidos.trim()}`.trim(),
      email: email.trim().toLowerCase(),
      telefono: telefono.trim(),
    });

    res.status(201).json({ mensaje: "Usuario creado" });
  } catch (error) {
    if (error.code === "ER_DUP_ENTRY") {
      return res.status(409).json({ error: "Ese email ya existe" });
    }
    console.error(error.message);
    res.status(500).json({ error: "Error en la base de datos" });
  }
});

// POST /login - entrega el token
authRouter.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body ?? {};
    const [filas] = await db.query(
      "SELECT * FROM usuarios WHERE email = ?", [String(email ?? "").trim().toLowerCase()]
    );
    const usuario = filas[0];
    if (!usuario) {
      return res.status(401).json({ error: "Email o clave incorrectos" });
    }

    const ok = await bcrypt.compare(String(password ?? ""), usuario.password);
    if (!ok) {
      return res.status(401).json({ error: "Email o clave incorrectos" });
    }

    const token = jwt.sign(
      { id: usuario.id, rol: usuario.rol, email: usuario.email, nombre: usuario.nombre },
      process.env.JWT_SECRET,
      { expiresIn: "1h" }
    );
    res.status(200).json({
      token,
      usuario: { id: usuario.id, nombre: usuario.nombre, email: usuario.email, rol: usuario.rol },
    });
  } catch (error) {
    console.error(error.message);
    res.status(500).json({ error: "Error en la base de datos" });
  }
});

// GET /perfil - datos del usuario conectado (sin la clave)
authRouter.get("/perfil", verificarToken, async (req, res) => {
  try {
    const [filas] = await db.query(
      "SELECT id, nombre, apellidos, email, telefono, rol FROM usuarios WHERE id = ?", [req.usuario.id]
    );
    if (filas.length === 0) {
      return res.status(404).json({ error: "El usuario ya no existe" });
    }
    res.status(200).json(filas[0]);
  } catch (error) {
    console.error(error.message);
    res.status(500).json({ error: "Error en la base de datos" });
  }
});
