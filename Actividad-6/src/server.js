import express from "express";
import { asegurarAdmin } from "./db.js";
import { authRouter } from "./routes/auth.routes.js";
import { eventosRouter } from "./routes/eventos.routes.js";

// server.js solo conecta las piezas: la lógica está en routes/
const app = express();
app.set("json spaces", 2);
app.use(express.json());

app.use(authRouter);                 // /registro y /login
app.use("/eventos", eventosRouter);

// Iniciar servidor (antes crea la cuenta admin si no existe)
asegurarAdmin()
  .then(() => {
    app.listen(3000, () => {
      console.log("Vibra API lista en http://localhost:3000");
    });
  })
  .catch((error) => {
    console.error("No se pudo conectar a MySQL:", error.message);
  });
