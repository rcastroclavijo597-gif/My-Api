// Reglas para revisar los datos que llegan en el body.
// Devuelven true si los datos sirven y false si no.

export const TIPOS = ["Boda", "Cumpleaños", "Evento corporativo", "Fiesta privada", "Concierto", "Otro"];
export const ESTADOS = ["nueva", "revision", "propuesta", "confirmada"];

const textoValido = (v) => typeof v === "string" && v.trim() !== "";
const fechaValida = (v) => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(new Date(v).getTime());
const invitadosValidos = (v) => Number.isInteger(v) && v > 0;
const precioValido = (v) => typeof v === "number" && Number.isFinite(v) && v >= 0;
const tipoValido = (v) => TIPOS.includes(v);
const estadoValido = (v) => ESTADOS.includes(v);

// POST y PUT: vienen todos los campos (el estado es opcional)
export function eventoValido({ cliente, tipo, fecha, ciudad, invitados, precio, estado }) {
  return textoValido(cliente) && tipoValido(tipo) && fechaValida(fecha) && textoValido(ciudad)
    && invitadosValidos(invitados) && precioValido(precio)
    && (estado === undefined || estadoValido(estado));
}

// PATCH: viene al menos un campo, y los que vienen son válidos
export function cambiosEventoValidos({ cliente, tipo, fecha, ciudad, invitados, precio, estado }) {
  const campos = { cliente, tipo, fecha, ciudad, invitados, precio, estado };
  if (Object.values(campos).every((v) => v === undefined)) return false;
  if (cliente !== undefined && !textoValido(cliente)) return false;
  if (tipo !== undefined && !tipoValido(tipo)) return false;
  if (fecha !== undefined && !fechaValida(fecha)) return false;
  if (ciudad !== undefined && !textoValido(ciudad)) return false;
  if (invitados !== undefined && !invitadosValidos(invitados)) return false;
  if (precio !== undefined && !precioValido(precio)) return false;
  if (estado !== undefined && !estadoValido(estado)) return false;
  return true;
}

// Registro y login: email y password obligatorios
export function credencialesValidas({ email, password }) {
  return textoValido(email) && textoValido(password);
}
