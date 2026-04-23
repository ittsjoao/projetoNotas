"use strict";
const electron = require("electron");
const api = {
  // Clients
  clientsList: (search) => electron.ipcRenderer.invoke("clients:list", search),
  clientsGet: (id) => electron.ipcRenderer.invoke("clients:get", id),
  clientsCreate: (data) => electron.ipcRenderer.invoke("clients:create", data),
  clientsUpdate: (id, data) => electron.ipcRenderer.invoke("clients:update", id, data),
  clientsDelete: (id) => electron.ipcRenderer.invoke("clients:delete", id),
  // Collaborators
  collaboratorsList: () => electron.ipcRenderer.invoke("collaborators:list"),
  collaboratorsCreate: (data) => electron.ipcRenderer.invoke("collaborators:create", data),
  collaboratorsDelete: (id) => electron.ipcRenderer.invoke("collaborators:delete", id),
  // Notes
  notesList: (filters) => electron.ipcRenderer.invoke("notes:list", filters),
  notesCreate: (data) => electron.ipcRenderer.invoke("notes:create", data),
  notesDelete: (id) => electron.ipcRenderer.invoke("notes:delete", id),
  notesGetNextNumber: () => electron.ipcRenderer.invoke("notes:getNextNumber"),
  notesRegeneratePdf: (noteId) => electron.ipcRenderer.invoke("notes:regeneratePdf", noteId),
  // Settings
  settingsGet: () => electron.ipcRenderer.invoke("settings:get"),
  settingsUpdate: (data) => electron.ipcRenderer.invoke("settings:update", data),
  settingsSelectFolder: () => electron.ipcRenderer.invoke("settings:selectFolder"),
  settingsSelectLogo: () => electron.ipcRenderer.invoke("settings:selectLogo"),
  // PDF
  pdfOpen: (filePath) => electron.ipcRenderer.invoke("pdf:open", filePath),
  pdfPrint: (filePath) => electron.ipcRenderer.invoke("pdf:print", filePath),
  // ViaCEP
  viaCepFetch: (cep) => electron.ipcRenderer.invoke("viacep:fetch", cep),
  // Backup
  backupStatus: () => electron.ipcRenderer.invoke("backup:status"),
  backupConnect: () => electron.ipcRenderer.invoke("backup:connect"),
  backupDisconnect: () => electron.ipcRenderer.invoke("backup:disconnect"),
  backupUpload: () => electron.ipcRenderer.invoke("backup:upload"),
  backupRestore: () => electron.ipcRenderer.invoke("backup:restore"),
  backupSetSchedule: (days) => electron.ipcRenderer.invoke("backup:setSchedule", days)
};
electron.contextBridge.exposeInMainWorld("api", api);
