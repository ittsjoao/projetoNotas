import { app, BrowserWindow, protocol, net } from 'electron'
import path from 'path'
import { pathToFileURL } from 'url'
import { initDatabase } from './database'
import { registerClientHandlers } from './ipc/clients'
import { registerNoteHandlers } from './ipc/notes'
import { registerSettingsHandlers } from './ipc/settings'
import { registerPdfHandlers } from './ipc/pdf'
import { registerCollaboratorHandlers } from './ipc/collaborators'
import { registerBackupHandlers, checkAndRunScheduledBackup } from './ipc/backup'
import { logger } from './logger'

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
    // Register media protocol
    protocol.handle('media', (req) => {
        const url = req.url

        let pathToServe = url.replace('media://', '')
        if (pathToServe.startsWith('/')) {
            pathToServe = pathToServe.slice(1)
        }

        const decodedUrl = decodeURIComponent(pathToServe)
        const normalizedPath = path.normalize(decodedUrl)

        try {
            // Check if it's a verify request or just malformed
            if (!decodedUrl) return new Response('Bad Request', { status: 400 })

            const fileUrl = pathToFileURL(normalizedPath).toString()

            return net.fetch(fileUrl)
        } catch (error) {
            return new Response('Internal Server Error', { status: 500 })
        }
    })

    logger.info('app:ready', { version: app.getVersion(), platform: process.platform })

    // Init database
    logger.info('app:database:init', {})
    initDatabase()
    logger.info('app:database:ready', {})
    checkAndRunScheduledBackup().catch((e) => logger.error('backup:startup_check:error', { error: e.message }))

    // Register IPC handlers
    logger.info('app:ipc:register_start', {})
    registerClientHandlers()
    registerCollaboratorHandlers()
    registerNoteHandlers()
    registerSettingsHandlers()
    registerPdfHandlers()
    registerBackupHandlers()
    logger.info('app:ipc:register_complete', {})

    // Create window
    logger.info('app:window:create', {})
    createWindow()
    logger.info('app:window:ready', {})

    app.on('activate', () => {
        if (BrowserWindow.getAllWindows().length === 0) createWindow()
    })
})

app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit()
})
