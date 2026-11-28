import mysql from "mysql2/promise";
import bcrypt from "bcryptjs";

// Conexión a MySQL. La clave sale del .env
export const db = mysql.createPool({
  host: "localhost",
  user: "root",
  password: process.env.DB_PASSWORD,
  database: "vibra",
  dateStrings: true, // las fechas llegan como texto "2026-12-15", sin cambios de zona horaria
});

// Devuelve el id del cliente con ese email; si no existe, lo crea
export async function asegurarCliente({ nombre, email, telefono = "", ciudad = "" }) {
  const [filas] = await db.query("SELECT id FROM clientes WHERE email = ?", [email]);
  if (filas.length > 0) return filas[0].id;

  const [resultado] = await db.query(
    "INSERT INTO clientes (nombre, email, telefono, ciudad) VALUES (?, ?, ?, ?)",
    [nombre, email, telefono, ciudad]
  );
  return resultado.insertId;
}

// Crea la cuenta admin la primera vez (admin@gmail.com / admin123)
export async function asegurarAdmin() {
  const email = process.env.ADMIN_EMAIL ?? "admin@gmail.com";
  const [filas] = await db.query("SELECT id FROM usuarios WHERE email = ?", [email]);
  if (filas.length > 0) return;

  const hash = await bcrypt.hash(process.env.ADMIN_PASSWORD ?? "admin123", 10);
  await db.query(
    "INSERT INTO usuarios (nombre, email, password, rol) VALUES (?, ?, ?, ?)",
    ["Admin", email, hash, "admin"]
  );
  console.log(`Cuenta admin creada: ${email}`);
}
