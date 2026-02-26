#!/usr/bin/env node

// Script para resetar o banco de dados
const fs = require("fs");
const path = require("path");
const os = require("os");

const dbPath = path.join(
  os.homedir(),
  ".config",
  "aluguel-notas",
  "aluguel-notas.db",
);

console.log("🔍 Procurando banco em:", dbPath);

if (fs.existsSync(dbPath)) {
  try {
    fs.unlinkSync(dbPath);
  } catch (error) {
    console.error("❌ Erro ao deletar banco:", error.message);
  }
} else {
  console.log("Banco não encontrado. Pode já estar resetado.");
}
