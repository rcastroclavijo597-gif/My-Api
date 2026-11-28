import { Router } from "express";
import { db, asegurarCliente } from "../db.js";
import {
  ESTADOS, validarSolicitud, validarEventoManual, validarCambiosSolicitud,
  validarPropuesta, calcularTotales,
} from "../validaciones.js";
import { verificarToken, soloAdmin } from "../middlewares/auth.middleware.js";

// Se monta en server.js con app.use("/solicitudes", solicitudesRouter)
export const solicitudesRouter = Router();
solicitudesRouter.use(verificarToken); // todas las rutas de solicitudes necesitan token

/* ---------- Ayudas ---------- */

// Una solicitud con los datos de su cliente
const SELECT_SOLICITUD = `
  SELECT s.*, c.nombre AS cliente_nombre, c.email AS cliente_email, c.telefono AS cliente_telefono
  FROM solicitudes s
  JOIN clientes c ON c.id = s.cliente_id`;

// Deja la solicitud lista para responder: código EV-xxxx y precio como número
const formatear = (s) => ({ codigo: `EV-${s.id}`, ...s, precio: Number(s.precio) });

async function buscarSolicitud(id) {
  const [filas] = await db.query(`${SELECT_SOLICITUD} WHERE s.id = ?`, [id]);
  return filas[0] ? formatear(filas[0]) : null;
}

// El admin ve todas; el cliente solo las suyas
const puedeVer = (usuario, solicitud) => usuario.rol === "admin" || solicitud.cliente_email === usuario.email;

// Busca la solicitud y revisa permisos. Si algo falla responde y devuelve null.
async function solicitudPermitida(req, res) {
  const solicitud = await buscarSolicitud(Number(req.params.id));
  if (!solicitud) {
    res.status(404).json({ error: "Solicitud no encontrada" });
    return null;
  }
  if (!puedeVer(req.usuario, solicitud)) {
    res.status(403).json({ error: "Esta solicitud no es tuya" });
    return null;
  }
  return solicitud;
}

function errorBD(res, error) {
  console.error(error.message);
  res.status(500).json({ error: "Error en la base de datos" });
}

/* ---------- Rutas ---------- */

// GET /solicitudes?estado=nueva - admin: todas · cliente: las suyas
solicitudesRouter.get("/", async (req, res) => {
  try {
    const { estado } = req.query;
    if (estado && !ESTADOS.includes(estado)) {
      return res.status(400).json({ error: `El estado debe ser uno de: ${ESTADOS.join(", ")}` });
    }

    const condiciones = [];
    const valores = [];
    if (req.usuario.rol !== "admin") { condiciones.push("c.email = ?"); valores.push(req.usuario.email); }
    if (estado) { condiciones.push("s.estado = ?"); valores.push(estado); }
    const where = condiciones.length ? ` WHERE ${condiciones.join(" AND ")}` : "";

    const [filas] = await db.query(`${SELECT_SOLICITUD}${where} ORDER BY s.id DESC`, valores);
    res.status(200).json(filas.map(formatear));
  } catch (error) {
    errorBD(res, error);
  }
});

// GET /solicitudes/:id - detalle con servicios, propuesta y mensajes
solicitudesRouter.get("/:id", async (req, res) => {
  try {
    const solicitud = await solicitudPermitida(req, res);
    if (!solicitud) return;

    const [servicios] = await db.query(
      `SELECT ss.servicio_id AS id, sv.nombre, ss.detalle
       FROM solicitud_servicios ss JOIN servicios sv ON sv.id = ss.servicio_id
       WHERE ss.solicitud_id = ?`, [solicitud.id]
    );

    const [propuestas] = await db.query("SELECT * FROM propuestas WHERE solicitud_id = ?", [solicitud.id]);
    let propuesta = null;
    if (propuestas.length > 0) {
      const p = propuestas[0];
      const [conceptos] = await db.query(
        "SELECT nombre, detalle, precio FROM propuesta_conceptos WHERE propuesta_id = ? ORDER BY id", [p.id]
      );
      propuesta = {
        estado: p.estado,
        mensaje: p.mensaje,
        conceptos: conceptos.map((c) => ({ ...c, precio: Number(c.precio) })),
        subtotal: Number(p.subtotal),
        iva: Number(p.iva),
        total: Number(p.total),
      };
    }

    const [mensajes] = await db.query(
      "SELECT autor, texto, fecha FROM mensajes WHERE solicitud_id = ? ORDER BY id", [solicitud.id]
    );

    res.status(200).json({ ...solicitud, servicios, propuesta, mensajes });
  } catch (error) {
    errorBD(res, error);
  }
});

// POST /solicitudes - cliente: pide un evento · admin: crea un evento manual
solicitudesRouter.post("/", async (req, res) => {
  try {
    const d = req.body ?? {};
    const esAdmin = req.usuario.rol === "admin";

    const error = esAdmin ? validarEventoManual(d) : validarSolicitud(d);
    if (error) {
      return res.status(400).json({ error });
    }

    // Los servicios tienen que existir en la tabla servicios
    const ids = d.servicios.map((s) => s.id);
    const [existentes] = await db.query(
      `SELECT id FROM servicios WHERE id IN (${ids.map(() => "?").join(", ")})`, ids
    );
    const faltan = ids.filter((id) => !existentes.some((s) => s.id === id));
    if (faltan.length > 0) {
      return res.status(400).json({ error: `Servicio desconocido: ${faltan.join(", ")}. Mira GET /servicios` });
    }

    // El cliente sale de su propia cuenta; el admin lo manda en el body
    let clienteId;
    if (esAdmin) {
      clienteId = await asegurarCliente({
        nombre: d.cliente.nombre.trim(),
        email: d.cliente.email.trim().toLowerCase(),
        telefono: d.cliente.telefono ?? "",
        ciudad: d.ciudad.trim(),
      });
    } else {
      const [usuarios] = await db.query("SELECT * FROM usuarios WHERE id = ?", [req.usuario.id]);
      const u = usuarios[0];
      clienteId = await asegurarCliente({
        nombre: `${u.nombre} ${u.apellidos}`.trim(), email: u.email, telefono: u.telefono, ciudad: d.ciudad.trim(),
      });
    }

    const [resultado] = await db.query(
      `INSERT INTO solicitudes (cliente_id, origen, tipo, fecha, invitados, ciudad, espacio, notas, precio, estado, cobro)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        clienteId, esAdmin ? "manual" : "web", d.tipo, d.fecha, d.invitados, d.ciudad.trim(), d.espacio,
        (d.notas ?? "").trim(),
        esAdmin ? d.precio : 0,
        esAdmin ? (d.estado ?? "nueva") : "nueva",
        esAdmin ? (d.cobro ?? "pendiente") : "pendiente",
      ]
    );

    for (const s of d.servicios) {
      await db.query(
        "INSERT INTO solicitud_servicios (solicitud_id, servicio_id, detalle) VALUES (?, ?, ?)",
        [resultado.insertId, s.id, String(s.detalle ?? "").trim()]
      );
    }

    res.status(201).json(await buscarSolicitud(resultado.insertId));
  } catch (error) {
    errorBD(res, error);
  }
});

// PATCH /solicitudes/:id - el admin cambia estado, cobro, precio o notas
solicitudesRouter.patch("/:id", soloAdmin, async (req, res) => {
  try {
    const solicitud = await buscarSolicitud(Number(req.params.id));
    if (!solicitud) {
      return res.status(404).json({ error: "Solicitud no encontrada" });
    }

    const { estado, cobro, precio, notas } = req.body ?? {};
    const error = validarCambiosSolicitud({ estado, cobro, precio, notas });
    if (error) {
      return res.status(400).json({ error });
    }

    if (estado !== undefined) solicitud.estado = estado;
    if (cobro !== undefined) solicitud.cobro = cobro;
    if (precio !== undefined) solicitud.precio = precio;
    if (notas !== undefined) solicitud.notas = notas.trim();

    await db.query(
      "UPDATE solicitudes SET estado = ?, cobro = ?, precio = ?, notas = ? WHERE id = ?",
      [solicitud.estado, solicitud.cobro, solicitud.precio, solicitud.notas, solicitud.id]
    );

    res.status(200).json(solicitud);
  } catch (error) {
    errorBD(res, error);
  }
});

// DELETE /solicitudes/:id - solo admin (borra también servicios, propuesta y mensajes)
solicitudesRouter.delete("/:id", soloAdmin, async (req, res) => {
  try {
    const [resultado] = await db.query("DELETE FROM solicitudes WHERE id = ?", [Number(req.params.id)]);
    if (resultado.affectedRows === 0) {
      return res.status(404).json({ error: "Solicitud no encontrada" });
    }
    res.status(204).send();
  } catch (error) {
    errorBD(res, error);
  }
});

// PUT /solicitudes/:id/propuesta - el admin guarda (enviar: false) o envía (enviar: true) el presupuesto
solicitudesRouter.put("/:id/propuesta", soloAdmin, async (req, res) => {
  try {
    const solicitud = await buscarSolicitud(Number(req.params.id));
    if (!solicitud) {
      return res.status(404).json({ error: "Solicitud no encontrada" });
    }
    if (solicitud.estado === "confirmada") {
      return res.status(409).json({ error: "La solicitud ya está confirmada, no se puede cambiar la propuesta" });
    }

    const { conceptos, mensaje = "", enviar = false } = req.body ?? {};
    const error = validarPropuesta({ conceptos });
    if (error) {
      return res.status(400).json({ error });
    }

    const { subtotal, iva, total } = calcularTotales(conceptos);
    const estadoPropuesta = enviar ? "enviada" : "borrador";

    // Una propuesta por solicitud: si ya existe se actualiza y se cambian sus conceptos
    const [existentes] = await db.query("SELECT id FROM propuestas WHERE solicitud_id = ?", [solicitud.id]);
    let propuestaId;
    if (existentes.length > 0) {
      propuestaId = existentes[0].id;
      await db.query(
        "UPDATE propuestas SET mensaje = ?, estado = ?, subtotal = ?, iva = ?, total = ? WHERE id = ?",
        [String(mensaje).trim(), estadoPropuesta, subtotal, iva, total, propuestaId]
      );
      await db.query("DELETE FROM propuesta_conceptos WHERE propuesta_id = ?", [propuestaId]);
    } else {
      const [resultado] = await db.query(
        "INSERT INTO propuestas (solicitud_id, mensaje, estado, subtotal, iva, total) VALUES (?, ?, ?, ?, ?, ?)",
        [solicitud.id, String(mensaje).trim(), estadoPropuesta, subtotal, iva, total]
      );
      propuestaId = resultado.insertId;
    }

    for (const c of conceptos) {
      await db.query(
        "INSERT INTO propuesta_conceptos (propuesta_id, nombre, detalle, precio) VALUES (?, ?, ?, ?)",
        [propuestaId, c.nombre.trim(), String(c.detalle ?? "").trim(), c.precio]
      );
    }

    // Al enviarla, la solicitud pasa a "propuesta" y el precio queda con IVA
    if (enviar) {
      await db.query("UPDATE solicitudes SET estado = 'propuesta', precio = ? WHERE id = ?", [total, solicitud.id]);
    }

    res.status(200).json({
      mensaje: enviar ? "Propuesta enviada al cliente" : "Propuesta guardada como borrador",
      estado: estadoPropuesta, subtotal, iva, total,
    });
  } catch (error) {
    errorBD(res, error);
  }
});

// POST /solicitudes/:id/aceptar - el cliente acepta la propuesta enviada
solicitudesRouter.post("/:id/aceptar", async (req, res) => {
  try {
    const solicitud = await solicitudPermitida(req, res);
    if (!solicitud) return;

    const [propuestas] = await db.query("SELECT * FROM propuestas WHERE solicitud_id = ?", [solicitud.id]);
    if (solicitud.estado !== "propuesta" || propuestas[0]?.estado !== "enviada") {
      return res.status(409).json({ error: "Esta solicitud no tiene una propuesta enviada para aceptar" });
    }

    await db.query("UPDATE propuestas SET estado = 'aceptada' WHERE id = ?", [propuestas[0].id]);
    await db.query("UPDATE solicitudes SET estado = 'confirmada' WHERE id = ?", [solicitud.id]);

    res.status(200).json({ mensaje: "¡Propuesta aceptada! Tu evento está confirmado", estado: "confirmada" });
  } catch (error) {
    errorBD(res, error);
  }
});

// GET /solicitudes/:id/mensajes - chat de la solicitud
solicitudesRouter.get("/:id/mensajes", async (req, res) => {
  try {
    const solicitud = await solicitudPermitida(req, res);
    if (!solicitud) return;

    const [mensajes] = await db.query(
      "SELECT autor, texto, fecha FROM mensajes WHERE solicitud_id = ? ORDER BY id", [solicitud.id]
    );
    res.status(200).json(mensajes);
  } catch (error) {
    errorBD(res, error);
  }
});

// POST /solicitudes/:id/mensajes - enviar un mensaje
solicitudesRouter.post("/:id/mensajes", async (req, res) => {
  try {
    const solicitud = await solicitudPermitida(req, res);
    if (!solicitud) return;

    const texto = String(req.body?.texto ?? "").trim();
    if (!texto) {
      return res.status(400).json({ error: "El mensaje no puede estar vacío" });
    }

    const autor = req.usuario.rol === "admin" ? "admin" : "cliente";
    await db.query(
      "INSERT INTO mensajes (solicitud_id, autor, texto) VALUES (?, ?, ?)", [solicitud.id, autor, texto]
    );
    res.status(201).json({ autor, texto });
  } catch (error) {
    errorBD(res, error);
  }
});
