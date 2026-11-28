import express from "express";
import { asegurarAdmin } from "./db.js";
import { authRouter } from "./routes/auth.routes.js";
import { serviciosRouter } from "./routes/servicios.routes.js";
import { solicitudesRouter } from "./routes/solicitudes.routes.js";
import { clientesRouter } from "./routes/clientes.routes.js";
import { resumenRouter } from "./routes/resumen.routes.js";

// server.js solo conecta las piezas: la lógica está en routes/
const app = express();
app.set("json spaces", 2);
app.use(express.json());

app.use(authRouter);                         // /registro, /login y /perfil
app.use("/servicios", serviciosRouter);
app.use("/solicitudes", solicitudesRouter);
app.use("/clientes", clientesRouter);
app.use("/resumen", resumenRouter);

// Iniciar servidor (antes crea la cuenta admin si no existe)
asegurarAdmin()
  .then(() => {
    app.listen(3000, () => {
      console.log("Vibra API lista en http://localhost:3000");
    });
  })
  .catch((error) => {
    console.error("No se pudo conectar a MySQL:", error.message);
    console.error("Revisa que MySQL esté encendido, que ejecutaste vibra.sql y la clave del .env");
  });
