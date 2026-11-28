import { Router } from "express";
import { db } from "../db.js";

// Se monta en server.js con app.use("/servicios", serviciosRouter)
export const serviciosRouter = Router();

// GET /servicios - catálogo (público)
serviciosRouter.get("/", async (req, res) => {
  try {
    const [filas] = await db.query("SELECT * FROM servicios");
    res.status(200).json(filas.map((s) => ({ ...s, precio_base: Number(s.precio_base) })));
  } catch (error) {
    console.error(error.message);
    res.status(500).json({ error: "Error en la base de datos" });
  }
});

// GET /servicios/:id
serviciosRouter.get("/:id", async (req, res) => {
  try {
    const [filas] = await db.query("SELECT * FROM servicios WHERE id = ?", [req.params.id]);
    if (filas.length === 0) {
      return res.status(404).json({ error: "No existe" });
    }
    res.status(200).json({ ...filas[0], precio_base: Number(filas[0].precio_base) });
  } catch (error) {
    console.error(error.message);
    res.status(500).json({ error: "Error en la base de datos" });
  }
});
