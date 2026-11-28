import { Router } from "express";
import { db } from "../db.js";
import { verificarToken, soloAdmin } from "../middlewares/auth.middleware.js";

// Se monta en server.js con app.use("/resumen", resumenRouter). Solo admin.
export const resumenRouter = Router();

// GET /resumen - números del panel de control
resumenRouter.get("/", verificarToken, soloAdmin, async (req, res) => {
  try {
    const [porEstado] = await db.query("SELECT estado, COUNT(*) AS total FROM solicitudes GROUP BY estado");
    const [cobros] = await db.query(
      "SELECT cobro, COUNT(*) AS eventos, COALESCE(SUM(precio), 0) AS importe FROM solicitudes GROUP BY cobro"
    );
    const [clientes] = await db.query("SELECT COUNT(*) AS total FROM clientes");

    const estados = { nueva: 0, revision: 0, propuesta: 0, confirmada: 0 };
    porEstado.forEach((f) => { estados[f.estado] = Number(f.total); });
    const pendiente = cobros.find((f) => f.cobro === "pendiente");
    const pagado = cobros.find((f) => f.cobro === "pagado");

    res.status(200).json({
      solicitudes: Object.values(estados).reduce((t, n) => t + n, 0),
      porEstado: estados,
      pendienteDeCobro: Number(pendiente?.importe ?? 0),
      eventosPendientes: Number(pendiente?.eventos ?? 0),
      facturacion: Number(pagado?.importe ?? 0),
      eventosPagados: Number(pagado?.eventos ?? 0),
      clientes: Number(clientes[0].total),
    });
  } catch (error) {
    console.error(error.message);
    res.status(500).json({ error: "Error en la base de datos" });
  }
});
