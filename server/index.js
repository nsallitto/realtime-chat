import express from "express";
import logger from "morgan";
import { Server } from "socket.io";
import { createServer } from "node:http";
import Database from "better-sqlite3";

const port = process.env.PORT ?? 3000;//puerto
const app = express();//iniciamos app con express
const server = createServer(app);//creamos servidor http

const io = new Server(server, { //iniciamos socket.io
  connectionStateRecovery: {},
});

// Base de datos
const db = new Database("./database.db");
db.pragma("journal_mode = WAL");

db.exec(`
  CREATE TABLE IF NOT EXISTS messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    content TEXT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  )
`);

// Conexión de clientes
io.on("connection", (socket) => {
  console.log("Conectado:", socket.id);

  // Enviar historial al cliente
  const rows = db.prepare("SELECT * FROM messages ORDER BY id ASC").all();
  rows.forEach((row) => {
    socket.emit("chat message", {
      content: row.content,
      id: row.id,
    });
  });

  // Escuchar mensajes nuevos
  socket.on("chat message", (msg) => {
    try {
      const stmt = db.prepare("INSERT INTO messages (content) VALUES (?)");
      const result = stmt.run(msg.content);

      // Emitir a todos los clientes
      io.emit("chat message", {
        senderId: socket.id,
        content: msg.content,
        id: result.lastInsertRowid,
      });
    } catch (error) {
      console.error("Error al guardar mensaje:", error);
    }
  });

  socket.on("disconnect", () => {
    console.log("Usuario desconectado:", socket.id);
  });
});

app.use(logger("dev"));
app.use(express.static("client"));

server.listen(port, () => {
  console.log(`Server running at http://localhost:${port}`);
});
