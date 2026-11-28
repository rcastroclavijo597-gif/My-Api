import { Router } from "express";
import { db } from "../db.js";
import { validarCliente } from "../validaciones.js";
import { verificarToken, soloAdmin } from "../middlewares/auth.middleware.js";

// Se monta en server.js con app.use("/clientes", clientesRouter). Solo admin.
export const clientesRouter = Router();
clientesRouter.use(verificarToken, soloAdmin);

// Cliente + cuántos eventos tiene + cuánto ha facturado
const SELECT_CLIENTES = `
  SELECT c.*, COUNT(s.id) AS eventos, COALESCE(SUM(s.precio), 0) AS facturacion
  FROM clientes c
  LEFT JOIN solicitudes s ON s.cliente_id = c.id`;

const formatear = (c) => ({ ...c, eventos: Number(c.eventos), facturacion: Number(c.facturacion) });

function errorBD(res, error) {
  console.error(error.message);
  res.status(500).json({ error: "Error en la base de datos" });
}

// GET /clientes?q=texto - lista (y busca por nombre o email)
clientesRouter.get("/", async (req, res) => {
  try {
    const q = String(req.query.q ?? "").trim();
    const where = q ? " WHERE c.nombre LIKE ? OR c.email LIKE ?" : "";
    const valores = q ? [`%${q}%`, `%${q}%`] : [];
    const [filas] = await db.query(`${SELECT_CLIENTES}${where} GROUP BY c.id ORDER BY c.nombre`, valores);
    res.status(200).json(filas.map(formatear));
  } catch (error) {
    errorBD(res, error);
  }
});

// GET /clientes/:id
clientesRouter.get("/:id", async (req, res) => {
  try {
    const [filas] = await db.query(`${SELECT_CLIENTES} WHERE c.id = ? GROUP BY c.id`, [Number(req.params.id)]);
    if (filas.length === 0) {
      return res.status(404).json({ error: "Cliente no encontrado" });
    }
    res.status(200).json(formatear(filas[0]));
  } catch (error) {
    errorBD(res, error);
  }
});

// POST /clientes - crear un cliente
clientesRouter.post("/", async (req, res) => {
  try {
    const { nombre, email, telefono = "", ciudad = "" } = req.body ?? {};
    const error = validarCliente({ nombre, email });
    if (error) {
      return res.status(400).json({ error });
    }

    const [resultado] = await db.query(
      "INSERT INTO clientes (nombre, email, telefono, ciudad) VALUES (?, ?, ?, ?)",
      [nombre.trim(), email.trim().toLowerCase(), String(telefono).trim(), String(ciudad).trim()]
    );
    res.status(201).json({
      id: resultado.insertId, nombre: nombre.trim(), email: email.trim().toLowerCase(),
      telefono: String(telefono).trim(), ciudad: String(ciudad).trim(),
    });
  } catch (error) {
    if (error.code === "ER_DUP_ENTRY") {
      return res.status(409).json({ error: "Ya existe un cliente con ese email" });
    }
    errorBD(res, error);
  }
});

// PUT /clientes/:id - cambiar nombre, teléfono y ciudad (el email no cambia)
clientesRouter.put("/:id", async (req, res) => {
  try {
    const id = Number(req.params.id);
    const { nombre, telefono = "", ciudad = "" } = req.body ?? {};
    const error = validarCliente({ nombre }, { conEmail: false });
    if (error) {
      return res.status(400).json({ error });
    }

    const [resultado] = await db.query(
      "UPDATE clientes SET nombre = ?, telefono = ?, ciudad = ? WHERE id = ?",
      [nombre.trim(), String(telefono).trim(), String(ciudad).trim(), id]
    );
    if (resultado.affectedRows === 0) {
      return res.status(404).json({ error: "Cliente no encontrado" });
    }
    res.status(200).json({ id, nombre: nombre.trim(), telefono: String(telefono).trim(), ciudad: String(ciudad).trim() });
  } catch (error) {
    errorBD(res, error);
  }
});

// DELETE /clientes/:id - no se puede si tiene eventos
clientesRouter.delete("/:id", async (req, res) => {
  try {
    const id = Number(req.params.id);
    const [eventos] = await db.query("SELECT COUNT(*) AS total FROM solicitudes WHERE cliente_id = ?", [id]);
    if (Number(eventos[0].total) > 0) {
      return res.status(409).json({ error: "No se puede borrar: el cliente tiene eventos" });
    }

    const [resultado] = await db.query("DELETE FROM clientes WHERE id = ?", [id]);
    if (resultado.affectedRows === 0) {
      return res.status(404).json({ error: "Cliente no encontrado" });
    }
    res.status(204).send();
  } catch (error) {
    errorBD(res, error);
  }
});
