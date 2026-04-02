import { contextBridge, ipcRenderer } from 'electron'
import type { ElectronAPI } from '@shared/types'

const api: ElectronAPI = {
    // Clients
    clientsList: (search?: string) => ipcRenderer.invoke('clients:list', search),
    clientsGet: (id: number) => ipcRenderer.invoke('clients:get', id),
    clientsCreate: (data) => ipcRenderer.invoke('clients:create', data),
    clientsUpdate: (id, data) => ipcRenderer.invoke('clients:update', id, data),
    clientsDelete: (id) => ipcRenderer.invoke('clients:delete', id),

    // Collaborators
    collaboratorsList: () => ipcRenderer.invoke('collaborators:list'),
    collaboratorsCreate: (data) => ipcRenderer.invoke('collaborators:create', data),
    collaboratorsDelete: (id) => ipcRenderer.invoke('collaborators:delete', id),

    // Notes
    notesList: (filters) => ipcRenderer.invoke('notes:list', filters),
    notesCreate: (data) => ipcRenderer.invoke('notes:create', data),
    notesDelete: (id) => ipcRenderer.invoke('notes:delete', id),
    notesGetNextNumber: () => ipcRenderer.invoke('notes:getNextNumber'),
    notesRegeneratePdf: (noteId) => ipcRenderer.invoke('notes:regeneratePdf', noteId),

    // Settings
    settingsGet: () => ipcRenderer.invoke('settings:get'),
    settingsUpdate: (data) => ipcRenderer.invoke('settings:update', data),
    settingsSelectFolder: () => ipcRenderer.invoke('settings:selectFolder'),
    settingsSelectLogo: () => ipcRenderer.invoke('settings:selectLogo'),

    // PDF
    pdfOpen: (filePath) => ipcRenderer.invoke('pdf:open', filePath),
    pdfPrint: (filePath) => ipcRenderer.invoke('pdf:print', filePath),

    // ViaCEP
    viaCepFetch: (cep) => ipcRenderer.invoke('viacep:fetch', cep),

    // Backup
    backupStatus: () => ipcRenderer.invoke('backup:status'),
    backupConnect: () => ipcRenderer.invoke('backup:connect'),
    backupDisconnect: () => ipcRenderer.invoke('backup:disconnect'),
    backupUpload: () => ipcRenderer.invoke('backup:upload'),
    backupRestore: () => ipcRenderer.invoke('backup:restore'),
    backupSetSchedule: (days: number) => ipcRenderer.invoke('backup:setSchedule', days),
}

contextBridge.exposeInMainWorld('api', api)
