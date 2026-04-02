# Google Drive Backup Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Permitir que o usuário faça backup e restauração do banco SQLite no Google Drive com OAuth2, com agendamento configurável.

**Architecture:** Um módulo IPC (`backup.ts`) no processo main gerencia OAuth2 PKCE via servidor HTTP local temporário, persiste tokens em `userData/google-tokens.json` e faz upload/download do arquivo `.db` via googleapis. A UI é uma nova seção na aba Configurações.

**Tech Stack:** Electron, TypeScript, `googleapis` npm package, better-sqlite3, React + Sonner (toasts)

---

> ⚠️ **PRÉ-REQUISITO (fazer antes de qualquer código):**
> 1. Acesse [console.cloud.google.com](https://console.cloud.google.com)
> 2. Crie um novo projeto (ex: "aluguel-notas")
> 3. Menu lateral → "APIs e Serviços" → "Biblioteca" → buscar "Google Drive API" → Ativar
> 4. Menu lateral → "APIs e Serviços" → "Credenciais" → "Criar credenciais" → "ID do cliente OAuth"
> 5. Tipo: **Aplicativo para computador**
> 6. Copie o `client_id` e o `client_secret` gerados
> 7. Em "URIs de redirecionamento autorizados" adicione: `http://localhost`
> 8. Cole os valores nas constantes do Task 3

---

### Task 1: Instalar dependência e migrar banco

**Files:**
- Modify: `src/main/database.ts:99-111` (bloco `noteMigrations`)

**Step 1: Instalar googleapis**

```bash
npm install googleapis
```

Esperado: `googleapis` aparece em `dependencies` no `package.json`.

**Step 2: Adicionar migrações de colunas**

Localizar o array `noteMigrations` em `src/main/database.ts` (linha ~99) e adicionar 2 entradas ao final:

```typescript
const noteMigrations = [
    "ALTER TABLE notes ADD COLUMN collaborator_id INTEGER REFERENCES collaborators(id)",
    "ALTER TABLE notes ADD COLUMN contract_pdf_path TEXT",
    "ALTER TABLE notes ADD COLUMN date_event TEXT",
    "ALTER TABLE notes ADD COLUMN date_prova TEXT",
    // backup
    "ALTER TABLE settings ADD COLUMN backup_schedule_days INTEGER DEFAULT 0",
    "ALTER TABLE settings ADD COLUMN backup_last_at TEXT",
]
```

**Step 3: Validar que o app ainda abre**

```bash
npm run dev
```

Esperado: app abre sem erros no terminal.

**Step 4: Commit**

```bash
git add src/main/database.ts package.json package-lock.json
git commit -m "feat: add googleapis dependency and backup columns to settings"
```

---

### Task 2: Adicionar tipos compartilhados

**Files:**
- Modify: `src/shared/types.ts:125-157` (interface `ElectronAPI` e final do arquivo)

**Step 1: Adicionar interface `BackupStatus`**

Inserir após a interface `NoteFilters` (linha ~122), antes do comentário `// IPC API types`:

```typescript
export interface BackupStatus {
    connected: boolean
    email: string | null
    lastBackup: string | null
    scheduleDays: number
}
```

**Step 2: Adicionar métodos backup à `ElectronAPI`**

Dentro da interface `ElectronAPI`, após o bloco `// PDF`, adicionar:

```typescript
// Backup
backupStatus: () => Promise<BackupStatus>
backupConnect: () => Promise<string>
backupDisconnect: () => Promise<void>
backupUpload: () => Promise<void>
backupRestore: () => Promise<void>
backupSetSchedule: (days: number) => Promise<void>
```

**Step 3: Verificar TypeScript**

```bash
npm run build 2>&1 | head -30
```

Esperado: sem erros de tipo.

**Step 4: Commit**

```bash
git add src/shared/types.ts
git commit -m "feat: add BackupStatus type and backup methods to ElectronAPI"
```

---

### Task 3: Criar módulo IPC de backup

**Files:**
- Create: `src/main/ipc/backup.ts`

**Step 1: Criar o arquivo com o código completo**

```typescript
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
    // Refresh automático se necessário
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

        // PKCE
        const codeVerifier = crypto.randomBytes(32).toString('base64url')
        const codeChallenge = crypto.createHash('sha256').update(codeVerifier).digest('base64url')

        // Encontrar porta livre
        let port = 42800
        const authUrl = oauth2.generateAuthUrl({
            access_type: 'offline',
            scope: SCOPES,
            code_challenge: codeChallenge,
            code_challenge_method: 'S256',
            redirect_uri: `http://localhost:${port}`,
            prompt: 'consent'
        })

        // Servidor local para capturar callback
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

        // Trocar code por tokens
        const oauth2WithPort = new google.auth.OAuth2(
            GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, `http://localhost:${port}`
        )
        const { tokens } = await oauth2WithPort.getToken({ code, codeVerifier })
        saveTokens(tokens)

        // Retornar email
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

        // Download para arquivo temporário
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

        // Cópia de segurança local antes de substituir
        fs.copyFileSync(DB_PATH, localBackupPath)

        // Substituir banco atual
        fs.copyFileSync(tempPath, DB_PATH)
        fs.unlinkSync(tempPath)

        // Reinicializar banco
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
```

**Step 2: Verificar TypeScript**

```bash
npm run build 2>&1 | head -30
```

Esperado: sem erros em `backup.ts`.

**Step 3: Commit**

```bash
git add src/main/ipc/backup.ts
git commit -m "feat: add Google Drive backup IPC handlers"
```

---

### Task 4: Registrar handlers e checar agendamento no startup

**Files:**
- Modify: `src/main/index.ts`

**Step 1: Adicionar imports no topo do arquivo**

```typescript
import { registerBackupHandlers, checkAndRunScheduledBackup } from './ipc/backup'
```

**Step 2: Registrar handler após os outros (linha ~74)**

Após `registerPdfHandlers()`, adicionar:

```typescript
registerBackupHandlers()
```

**Step 3: Checar agendamento após initDatabase (linha ~65)**

Após `initDatabase()` e seu log, adicionar:

```typescript
// Checar backup agendado
checkAndRunScheduledBackup().catch((e) => logger.error('backup:startup_check:error', { error: e.message }))
```

**Step 4: Validar que o app abre sem erros**

```bash
npm run dev
```

Esperado: app abre, sem erros no terminal.

**Step 5: Commit**

```bash
git add src/main/index.ts
git commit -m "feat: register backup handlers and check scheduled backup on startup"
```

---

### Task 5: Expor handlers no preload

**Files:**
- Modify: `src/preload/index.ts`

**Step 1: Adicionar entradas no objeto `api`**

Após o bloco `// ViaCEP`, adicionar:

```typescript
// Backup
backupStatus: () => ipcRenderer.invoke('backup:status'),
backupConnect: () => ipcRenderer.invoke('backup:connect'),
backupDisconnect: () => ipcRenderer.invoke('backup:disconnect'),
backupUpload: () => ipcRenderer.invoke('backup:upload'),
backupRestore: () => ipcRenderer.invoke('backup:restore'),
backupSetSchedule: (days: number) => ipcRenderer.invoke('backup:setSchedule', days),
```

**Step 2: Verificar TypeScript**

```bash
npm run build 2>&1 | head -20
```

Esperado: sem erros.

**Step 3: Commit**

```bash
git add src/preload/index.ts
git commit -m "feat: expose backup IPC handlers via contextBridge"
```

---

### Task 6: Adicionar seção de Backup na UI de Configurações

**Files:**
- Modify: `src/renderer/src/components/settings/SettingsTab.tsx`

**Step 1: Adicionar import do tipo**

Adicionar `BackupStatus` ao import de `@shared/types`:

```typescript
import type { Settings, SettingsInput, BackupStatus } from '@shared/types'
```

**Step 2: Adicionar estados de backup**

Dentro do componente `SettingsTab`, após os estados existentes:

```typescript
const [backupStatus, setBackupStatus] = useState<BackupStatus | null>(null)
const [backupLoading, setBackupLoading] = useState(false)
const [restoreLoading, setRestoreLoading] = useState(false)
```

**Step 3: Carregar status no useEffect**

Dentro de `loadSettings`, após `setSettings(data)`:

```typescript
const bStatus = await window.api.backupStatus()
setBackupStatus(bStatus)
```

**Step 4: Adicionar handlers de backup**

Após a função `loadSettings`, adicionar:

```typescript
const handleBackupConnect = async () => {
    try {
        const email = await window.api.backupConnect()
        toast.success(`Conectado como ${email}`)
        const bStatus = await window.api.backupStatus()
        setBackupStatus(bStatus)
    } catch (err: any) {
        toast.error(err.message || 'Erro ao conectar com Google')
    }
}

const handleBackupDisconnect = async () => {
    await window.api.backupDisconnect()
    setBackupStatus(prev => prev ? { ...prev, connected: false, email: null } : null)
    toast.success('Desconectado do Google Drive')
}

const handleBackupUpload = async () => {
    setBackupLoading(true)
    try {
        await window.api.backupUpload()
        toast.success('Backup enviado ao Google Drive!')
        const bStatus = await window.api.backupStatus()
        setBackupStatus(bStatus)
    } catch (err: any) {
        toast.error(err.message || 'Erro ao fazer backup')
    }
    setBackupLoading(false)
}

const handleBackupRestore = async () => {
    if (!confirm('Isso substituirá todos os dados locais pelo backup. Continuar?')) return
    setRestoreLoading(true)
    try {
        await window.api.backupRestore()
        toast.success('Backup restaurado! Reinicie o app para garantir consistência.')
    } catch (err: any) {
        toast.error(err.message || 'Erro ao restaurar backup')
    }
    setRestoreLoading(false)
}

const handleScheduleChange = async (days: number) => {
    await window.api.backupSetSchedule(days)
    setBackupStatus(prev => prev ? { ...prev, scheduleDays: days } : null)
}
```

**Step 5: Adicionar seção de UI no JSX**

No final do JSX retornado (antes do último `</div>` de fechamento), adicionar após o último `AccordionItem`:

```tsx
{/* Backup Google Drive */}
<div className="mt-6 border rounded-lg p-4 space-y-4">
    <h3 className="font-semibold text-base flex items-center gap-2">
        ☁️ Backup no Google Drive
    </h3>

    {!backupStatus?.connected ? (
        <Button onClick={handleBackupConnect} variant="outline">
            Conectar com Google Drive
        </Button>
    ) : (
        <div className="space-y-4">
            <div className="flex items-center justify-between">
                <div className="text-sm">
                    <span className="text-green-600 font-medium">● Conectado</span>
                    <span className="text-muted-foreground ml-2">{backupStatus.email}</span>
                </div>
                <Button variant="ghost" size="sm" onClick={handleBackupDisconnect}>
                    Desconectar
                </Button>
            </div>

            {backupStatus.lastBackup && (
                <p className="text-sm text-muted-foreground">
                    Último backup: {new Date(backupStatus.lastBackup).toLocaleString('pt-BR')}
                </p>
            )}

            <div className="flex items-center gap-3">
                <Label className="text-sm">Periodicidade:</Label>
                <select
                    className="border rounded px-2 py-1 text-sm"
                    value={backupStatus.scheduleDays}
                    onChange={(e) => handleScheduleChange(Number(e.target.value))}
                >
                    <option value={0}>Manual</option>
                    <option value={1}>A cada 1 dia</option>
                    <option value={7}>A cada 7 dias</option>
                    <option value={30}>A cada 30 dias</option>
                </select>
            </div>

            <div className="flex gap-3">
                <Button onClick={handleBackupUpload} disabled={backupLoading} variant="default">
                    {backupLoading ? 'Enviando...' : 'Fazer Backup Agora'}
                </Button>
                <Button onClick={handleBackupRestore} disabled={restoreLoading} variant="outline">
                    {restoreLoading ? 'Restaurando...' : 'Restaurar Backup'}
                </Button>
            </div>
        </div>
    )}
</div>
```

**Step 6: Verificar TypeScript e testar UI**

```bash
npm run dev
```

Verificar:
- Aba Configurações mostra a seção "Backup no Google Drive"
- Botão "Conectar com Google Drive" aparece quando desconectado
- Após preencher `GOOGLE_CLIENT_ID` e `GOOGLE_CLIENT_SECRET` no Task 3, testar o fluxo completo

**Step 7: Commit**

```bash
git add src/renderer/src/components/settings/SettingsTab.tsx
git commit -m "feat: add Google Drive backup section to Settings UI"
```

---

## Validação manual completa

1. Preencher `GOOGLE_CLIENT_ID` e `GOOGLE_CLIENT_SECRET` em `src/main/ipc/backup.ts`
2. `npm run dev`
3. Ir em Configurações → seção "Backup no Google Drive"
4. Clicar "Conectar com Google Drive" → browser abre → login Google → autorizar
5. App exibe email conectado
6. Clicar "Fazer Backup Agora" → toast de sucesso → data/hora do último backup aparece
7. Verificar no Google Drive que o arquivo `aluguel-notas-backup.db` existe
8. Configurar periodicidade para "1 dia" → fechar e reabrir o app → backup automático dispara
9. Clicar "Restaurar Backup" → confirmar → toast de sucesso
