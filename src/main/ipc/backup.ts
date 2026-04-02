import { ipcMain, shell, app, Notification } from 'electron'
import http from 'http'
import path from 'path'
import fs from 'fs'
import crypto from 'crypto'
import { google } from 'googleapis'
import { getSqlite, initDatabase } from '../database'
import { logger } from '../logger'

// ─── PREENCHA APÓS CRIAR PROJETO NO GOOGLE CLOUD CONSOLE ───
const GOOGLE_CLIENT_ID = 'SEU_CLIENT_ID_AQUI'
const GOOGLE_CLIENT_SECRET = 'SEU_CLIENT_SECRET_AQUI'
// ────────────────────────────────────────────────────────────

const SCOPES = ['https://www.googleapis.com/auth/drive.file']
const TOKENS_PATH = path.join(app.getPath('userData'), 'google-tokens.json')
const DB_PATH = path.join(app.getPath('userData'), 'aluguel-notas.db')
const BACKUP_FILENAME = 'aluguel-notas-backup.db'

function loadTokens(): any | null {
    try {
        if (fs.existsSync(TOKENS_PATH)) {
            return JSON.parse(fs.readFileSync(TOKENS_PATH, 'utf-8'))
        }
    } catch { /* ignore */ }
    return null
}

function saveTokens(tokens: any): void {
    fs.writeFileSync(TOKENS_PATH, JSON.stringify(tokens))
}

function makeOAuth2Client() {
    return new google.auth.OAuth2(GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, 'http://localhost')
}

async function getAuthorizedClient() {
    const tokens = loadTokens()
    if (!tokens) throw new Error('Não conectado ao Google Drive')
    const oauth2 = makeOAuth2Client()
    oauth2.setCredentials(tokens)
    const { credentials } = await oauth2.refreshAccessToken()
    saveTokens(credentials)
    oauth2.setCredentials(credentials)
    return oauth2
}

async function findBackupFileId(drive: any): Promise<string | null> {
    const res = await drive.files.list({
        q: `name='${BACKUP_FILENAME}' and trashed=false`,
        fields: 'files(id)',
        spaces: 'drive'
    })
    return res.data.files?.[0]?.id ?? null
}

export function registerBackupHandlers(): void {

    ipcMain.handle('backup:status', async () => {
        const tokens = loadTokens()
        if (!tokens) return { connected: false, email: null, lastBackup: null, scheduleDays: 0 }

        let email: string | null = null
        try {
            const oauth2 = makeOAuth2Client()
            oauth2.setCredentials(tokens)
            const oauth2Api = google.oauth2({ version: 'v2', auth: oauth2 })
            const info = await oauth2Api.userinfo.get()
            email = info.data.email ?? null
        } catch { /* token inválido */ }

        const sqlite = getSqlite()
        const row = sqlite.prepare('SELECT backup_schedule_days, backup_last_at FROM settings WHERE id = 1').get() as any

        return {
            connected: !!email,
            email,
            lastBackup: row?.backup_last_at ?? null,
            scheduleDays: row?.backup_schedule_days ?? 0
        }
    })

    ipcMain.handle('backup:connect', async () => {
        const oauth2 = makeOAuth2Client()

        const codeVerifier = crypto.randomBytes(32).toString('base64url')
        const codeChallenge = crypto.createHash('sha256').update(codeVerifier).digest('base64url')

        const port = 42800
        const oauth2WithPort = new google.auth.OAuth2(
            GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, `http://localhost:${port}`
        )

        const authUrl = oauth2WithPort.generateAuthUrl({
            access_type: 'offline',
            scope: SCOPES,
            code_challenge: codeChallenge,
            code_challenge_method: 'S256',
            prompt: 'consent'
        })

        const code = await new Promise<string>((resolve, reject) => {
            const server = http.createServer((req, res) => {
                const url = new URL(req.url!, `http://localhost:${port}`)
                const code = url.searchParams.get('code')
                res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' })
                res.end('<h2>Autorizado! Pode fechar esta aba.</h2>')
                server.close()
                if (code) resolve(code)
                else reject(new Error('Código não recebido'))
            })
            server.listen(port, () => {
                shell.openExternal(authUrl)
            })
            setTimeout(() => { server.close(); reject(new Error('Timeout de autenticação')) }, 120000)
        })

        const { tokens } = await oauth2WithPort.getToken({ code, codeVerifier })
        saveTokens(tokens)

        oauth2WithPort.setCredentials(tokens)
        const oauth2Api = google.oauth2({ version: 'v2', auth: oauth2WithPort })
        const info = await oauth2Api.userinfo.get()
        return info.data.email ?? 'conta conectada'
    })

    ipcMain.handle('backup:disconnect', async () => {
        if (fs.existsSync(TOKENS_PATH)) fs.unlinkSync(TOKENS_PATH)
    })

    ipcMain.handle('backup:upload', async () => {
        const auth = await getAuthorizedClient()
        const drive = google.drive({ version: 'v3', auth })

        const fileStream = fs.createReadStream(DB_PATH)
        const existingId = await findBackupFileId(drive)

        if (existingId) {
            await drive.files.update({
                fileId: existingId,
                media: { mimeType: 'application/octet-stream', body: fileStream }
            })
        } else {
            await drive.files.create({
                requestBody: { name: BACKUP_FILENAME },
                media: { mimeType: 'application/octet-stream', body: fileStream }
            })
        }

        const now = new Date().toLocaleString('sv-SE').replace('T', ' ').substring(0, 19)
        getSqlite().prepare('UPDATE settings SET backup_last_at = ? WHERE id = 1').run(now)
        logger.info('backup:upload:success', { at: now })
    })

    ipcMain.handle('backup:restore', async () => {
        const auth = await getAuthorizedClient()
        const drive = google.drive({ version: 'v3', auth })

        const fileId = await findBackupFileId(drive)
        if (!fileId) throw new Error('Nenhum backup encontrado no Google Drive')

        const tempPath = path.join(app.getPath('userData'), 'aluguel-notas-restore-temp.db')
        const localBackupPath = path.join(app.getPath('userData'), 'aluguel-notas-pre-restore.db')

        const dest = fs.createWriteStream(tempPath)
        const res = await drive.files.get(
            { fileId, alt: 'media' },
            { responseType: 'stream' }
        )
        await new Promise<void>((resolve, reject) => {
            (res.data as any).pipe(dest)
            dest.on('finish', resolve)
            dest.on('error', reject)
        })

        fs.copyFileSync(DB_PATH, localBackupPath)
        fs.copyFileSync(tempPath, DB_PATH)
        fs.unlinkSync(tempPath)

        initDatabase()

        new Notification({
            title: 'Backup restaurado',
            body: 'O banco de dados foi restaurado com sucesso. Reinicie o app.'
        }).show()

        logger.info('backup:restore:success', {})
    })

    ipcMain.handle('backup:setSchedule', async (_event, days: number) => {
        getSqlite().prepare('UPDATE settings SET backup_schedule_days = ? WHERE id = 1').run(days)
    })
}

export async function checkAndRunScheduledBackup(): Promise<void> {
    const tokens = loadTokens()
    if (!tokens) return

    const sqlite = getSqlite()
    const row = sqlite.prepare('SELECT backup_schedule_days, backup_last_at FROM settings WHERE id = 1').get() as any
    const scheduleDays: number = row?.backup_schedule_days ?? 0
    if (scheduleDays <= 0) return

    const lastBackup = row?.backup_last_at ? new Date(row.backup_last_at).getTime() : 0
    const elapsed = Date.now() - lastBackup
    const threshold = scheduleDays * 24 * 60 * 60 * 1000

    if (elapsed >= threshold) {
        try {
            const auth = await getAuthorizedClient()
            const drive = google.drive({ version: 'v3', auth })
            const fileStream = fs.createReadStream(DB_PATH)
            const existingId = await findBackupFileId(drive)

            if (existingId) {
                await drive.files.update({
                    fileId: existingId,
                    media: { mimeType: 'application/octet-stream', body: fileStream }
                })
            } else {
                await drive.files.create({
                    requestBody: { name: BACKUP_FILENAME },
                    media: { mimeType: 'application/octet-stream', body: fileStream }
                })
            }

            const now = new Date().toLocaleString('sv-SE').replace('T', ' ').substring(0, 19)
            sqlite.prepare('UPDATE settings SET backup_last_at = ? WHERE id = 1').run(now)

            new Notification({
                title: 'Backup automático realizado',
                body: `Backup enviado ao Google Drive em ${new Date().toLocaleString('pt-BR')}`
            }).show()

            logger.info('backup:scheduled:success', { scheduleDays, at: now })
        } catch (err: any) {
            logger.error('backup:scheduled:error', { error: err.message })
        }
    }
}
