import mysql from "mysql2/promise";
import bcrypt from "bcryptjs";

// Conexión a MySQL. La clave sale del .env
export const db = mysql.createPool({
  host: "localhost",
  user: "root",
  password: process.env.DB_PASSWORD,
  database: "vibra",
  dateStrings: true, // las fechas llegan como "2026-12-19"
});

// Crea la cuenta admin la primera vez (admin@gmail.com / admin123)
export async function asegurarAdmin() {
  const [filas] = await db.query("SELECT id FROM usuarios WHERE email = ?", ["admin@gmail.com"]);
  if (filas.length > 0) return;

  const hash = await bcrypt.hash("admin123", 10);
  await db.query(
    "INSERT INTO usuarios (email, password, rol) VALUES (?, ?, ?)", ["admin@gmail.com", hash, "admin"]
  );
  console.log("Cuenta admin creada: admin@gmail.com / admin123");
}
