import { app, BrowserWindow } from 'electron'
import path from 'path'
import { initDatabase } from './database'
import { registerClientHandlers } from './ipc/clients'
import { registerNoteHandlers } from './ipc/notes'
import { registerSettingsHandlers } from './ipc/settings'
import { registerPdfHandlers } from './ipc/pdf'

function createWindow(): void {
    const mainWindow = new BrowserWindow({
        width: 1200,
        height: 800,
        minWidth: 900,
        minHeight: 600,
        webPreferences: {
            preload: path.join(__dirname, '../preload/index.js'),
            sandbox: false
        },
        icon: path.join(__dirname, '../../resources/icon.png'),
        title: 'Aluguel Notas',
        autoHideMenuBar: true
    })

    // Load renderer
    if (process.env['ELECTRON_RENDERER_URL']) {
        mainWindow.loadURL(process.env['ELECTRON_RENDERER_URL'])
    } else {
        mainWindow.loadFile(path.join(__dirname, '../renderer/index.html'))
    }
}

app.whenReady().then(() => {
    // Init database
    initDatabase()

    // Register IPC handlers
    registerClientHandlers()
    registerNoteHandlers()
    registerSettingsHandlers()
    registerPdfHandlers()

    // Create window
    createWindow()

    app.on('activate', () => {
        if (BrowserWindow.getAllWindows().length === 0) createWindow()
    })
})

app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit()
})
