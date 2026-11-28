import { Router } from "express";
import { db } from "../db.js";
import { eventoValido, cambiosEventoValidos } from "../validaciones.js";
import { verificarToken, soloAdmin } from "../middlewares/auth.middleware.js";

// Se monta en server.js con app.use("/eventos", eventosRouter),
// por eso aquí las rutas empiezan en "/" y no en "/eventos".
export const eventosRouter = Router();

// MySQL devuelve el precio como texto ("2807.20"): lo pasamos a número
const formatear = (e) => ({ ...e, precio: Number(e.precio) });

// GET /eventos - listar todos
eventosRouter.get("/", async (req, res) => {
  try {
    const [filas] = await db.query("SELECT * FROM eventos");
    res.status(200).json(filas.map(formatear));
  } catch (error) {
    console.error(error.message);
    res.status(500).json({ error: "Error en la base de datos" });
  }
});

// GET /eventos/:id - ver uno
eventosRouter.get("/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const [filas] = await db.query(
      "SELECT * FROM eventos WHERE id = ?", [id]
    );

    if (filas.length === 0) {
      return res.status(404).json({ error: "No existe" });
    }

    res.status(200).json(formatear(filas[0]));
  } catch (error) {
    console.error(error.message);
    res.status(500).json({ error: "Error en la base de datos" });
  }
});

// POST /eventos - crear un evento
eventosRouter.post("/", verificarToken, async (req, res) => {
  try {
    const { cliente, tipo, fecha, ciudad, invitados, precio, estado = "nueva" } = req.body ?? {};

    if (!eventoValido({ cliente, tipo, fecha, ciudad, invitados, precio, estado })) {
      return res.status(400).json({ error: "Los datos del evento no son válidos" });
    }

    const [resultado] = await db.query(
      "INSERT INTO eventos (cliente, tipo, fecha, ciudad, invitados, precio, estado) VALUES (?, ?, ?, ?, ?, ?, ?)",
      [cliente.trim(), tipo, fecha, ciudad.trim(), invitados, precio, estado]
    );

    res.status(201).json({
      id: resultado.insertId, cliente: cliente.trim(), tipo, fecha, ciudad: ciudad.trim(), invitados, precio, estado,
    });
  } catch (error) {
    console.error(error.message);
    res.status(500).json({ error: "Error en la base de datos" });
  }
});

// PUT /eventos/:id - reemplazar todos los datos
eventosRouter.put("/:id", verificarToken, async (req, res) => {
  try {
    const id = Number(req.params.id);

    const [filas] = await db.query(
      "SELECT * FROM eventos WHERE id = ?", [id]
    );
    if (filas.length === 0) {
      return res.status(404).json({ error: "Evento no encontrado" });
    }

    const { cliente, tipo, fecha, ciudad, invitados, precio, estado = filas[0].estado } = req.body ?? {};
    if (!eventoValido({ cliente, tipo, fecha, ciudad, invitados, precio, estado })) {
      return res.status(400).json({ error: "Los datos del evento no son válidos" });
    }

    await db.query(
      "UPDATE eventos SET cliente = ?, tipo = ?, fecha = ?, ciudad = ?, invitados = ?, precio = ?, estado = ? WHERE id = ?",
      [cliente.trim(), tipo, fecha, ciudad.trim(), invitados, precio, estado, id]
    );

    res.status(200).json({ id, cliente: cliente.trim(), tipo, fecha, ciudad: ciudad.trim(), invitados, precio, estado });
  } catch (error) {
    console.error(error.message);
    res.status(500).json({ error: "Error en la base de datos" });
  }
});

// PATCH /eventos/:id - actualizar algunos datos (por ejemplo solo el estado)
eventosRouter.patch("/:id", verificarToken, async (req, res) => {
  try {
    const id = Number(req.params.id);

    const [filas] = await db.query(
      "SELECT * FROM eventos WHERE id = ?", [id]
    );
    if (filas.length === 0) {
      return res.status(404).json({ error: "Evento no encontrado" });
    }

    const evento = formatear(filas[0]);
    const { cliente, tipo, fecha, ciudad, invitados, precio, estado } = req.body ?? {};

    if (!cambiosEventoValidos({ cliente, tipo, fecha, ciudad, invitados, precio, estado })) {
      return res.status(400).json({ error: "Los datos para actualizar no son válidos" });
    }

    if (cliente !== undefined) evento.cliente = cliente.trim();
    if (tipo !== undefined) evento.tipo = tipo;
    if (fecha !== undefined) evento.fecha = fecha;
    if (ciudad !== undefined) evento.ciudad = ciudad.trim();
    if (invitados !== undefined) evento.invitados = invitados;
    if (precio !== undefined) evento.precio = precio;
    if (estado !== undefined) evento.estado = estado;

    await db.query(
      "UPDATE eventos SET cliente = ?, tipo = ?, fecha = ?, ciudad = ?, invitados = ?, precio = ?, estado = ? WHERE id = ?",
      [evento.cliente, evento.tipo, evento.fecha, evento.ciudad, evento.invitados, evento.precio, evento.estado, id]
    );

    res.status(200).json(evento);
  } catch (error) {
    console.error(error.message);
    res.status(500).json({ error: "Error en la base de datos" });
  }
});

// DELETE /eventos/:id - solo admin
eventosRouter.delete("/:id", verificarToken, soloAdmin, async (req, res) => {
  try {
    const id = Number(req.params.id);

    const [resultado] = await db.query(
      "DELETE FROM eventos WHERE id = ?", [id]
    );
    if (resultado.affectedRows === 0) {
      return res.status(404).json({ error: "Evento no encontrado" });
    }

    res.status(204).send();
  } catch (error) {
    console.error(error.message);
    res.status(500).json({ error: "Error en la base de datos" });
  }
});
