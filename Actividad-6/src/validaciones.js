// Reglas para revisar los datos que llegan en el body.
// Cada función devuelve un mensaje de error, o null si todo está bien.

export const TIPOS_EVENTO = ["Boda", "Cumpleaños", "Evento corporativo", "Fiesta privada", "Concierto", "Otro"];
export const INVITADOS = ["Menos de 50", "50 a 100", "100 a 200", "Más de 200"];
export const ESPACIOS = ["Interior", "Exterior", "Interior y exterior"];
export const ESTADOS = ["nueva", "revision", "propuesta", "confirmada"];
export const COBROS = ["pendiente", "pagado"];
export const IVA = 0.21;

const textoValido = (v) => typeof v === "string" && v.trim() !== "";
const emailValido = (v) => typeof v === "string" && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v);
const numeroValido = (v) => typeof v === "number" && Number.isFinite(v) && v >= 0;

function hoy() {
  const h = new Date();
  return `${h.getFullYear()}-${String(h.getMonth() + 1).padStart(2, "0")}-${String(h.getDate()).padStart(2, "0")}`;
}

// POST /registro
export function validarRegistro({ nombre, email, telefono, password }) {
  if (!textoValido(nombre)) return "El nombre es obligatorio";
  if (!emailValido(email)) return "El email no es válido";
  if (!textoValido(telefono)) return "El teléfono es obligatorio";
  if (typeof password !== "string" || password.length < 8) return "La contraseña debe tener mínimo 8 caracteres";
  return null;
}

// POST /solicitudes — datos del evento
export function validarSolicitud({ tipo, fecha, invitados, ciudad, espacio, servicios }, { permitirPasada = false } = {}) {
  if (!TIPOS_EVENTO.includes(tipo)) return `El tipo debe ser uno de: ${TIPOS_EVENTO.join(", ")}`;
  if (typeof fecha !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(fecha)) return "La fecha debe tener formato AAAA-MM-DD";
  if (!permitirPasada && fecha < hoy()) return "La fecha no puede ser pasada";
  if (!INVITADOS.includes(invitados)) return `Invitados debe ser uno de: ${INVITADOS.join(", ")}`;
  if (!textoValido(ciudad)) return "La ciudad es obligatoria";
  if (!ESPACIOS.includes(espacio)) return `El espacio debe ser uno de: ${ESPACIOS.join(", ")}`;
  if (!Array.isArray(servicios) || servicios.length === 0) return "Elige al menos un servicio";
  if (servicios.some((s) => !textoValido(s?.id))) return "Cada servicio necesita su id (mira GET /servicios)";
  return null;
}

// POST /solicitudes hecho por el admin — además necesita el cliente y el precio
export function validarEventoManual(d) {
  const error = validarSolicitud(d, { permitirPasada: true });
  if (error) return error;
  if (!textoValido(d.cliente?.nombre)) return "El nombre del cliente es obligatorio";
  if (!emailValido(d.cliente?.email)) return "El email del cliente no es válido";
  if (!numeroValido(d.precio) || d.precio === 0) return "El precio debe ser un número mayor que 0";
  if (d.estado !== undefined && !ESTADOS.includes(d.estado)) return `El estado debe ser uno de: ${ESTADOS.join(", ")}`;
  if (d.cobro !== undefined && !COBROS.includes(d.cobro)) return `El cobro debe ser uno de: ${COBROS.join(", ")}`;
  return null;
}

// PATCH /solicitudes/:id — al menos un campo, y los que vienen son válidos
export function validarCambiosSolicitud({ estado, cobro, precio, notas }) {
  if (estado === undefined && cobro === undefined && precio === undefined && notas === undefined) {
    return "Envía al menos uno de: estado, cobro, precio, notas";
  }
  if (estado !== undefined && !ESTADOS.includes(estado)) return `El estado debe ser uno de: ${ESTADOS.join(", ")}`;
  if (cobro !== undefined && !COBROS.includes(cobro)) return `El cobro debe ser uno de: ${COBROS.join(", ")}`;
  if (precio !== undefined && !numeroValido(precio)) return "El precio debe ser un número mayor o igual a 0";
  if (notas !== undefined && typeof notas !== "string") return "Las notas deben ser texto";
  return null;
}

// PUT /solicitudes/:id/propuesta
export function validarPropuesta({ conceptos }) {
  if (!Array.isArray(conceptos) || conceptos.length === 0) return "Añade al menos un concepto";
  for (const c of conceptos) {
    if (!textoValido(c?.nombre)) return "Cada concepto necesita un nombre";
    if (!numeroValido(c?.precio) || c.precio === 0) return `El concepto "${c.nombre}" necesita un precio mayor que 0`;
  }
  return null;
}

// Clientes (POST y PUT)
export function validarCliente({ nombre, email }, { conEmail = true } = {}) {
  if (!textoValido(nombre)) return "El nombre es obligatorio";
  if (conEmail && !emailValido(email)) return "El email no es válido";
  return null;
}

// Subtotal + IVA 21 % = total
export function calcularTotales(conceptos) {
  const subtotal = conceptos.reduce((t, c) => t + c.precio, 0);
  const iva = Math.round(subtotal * IVA * 100) / 100;
  return { subtotal, iva, total: Math.round((subtotal + iva) * 100) / 100 };
}
