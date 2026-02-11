import { ipcMain, dialog, BrowserWindow } from 'electron'
import { getSqlite } from '../database'
import type { SettingsInput, Settings } from '@shared/types'
import { settingsSchema } from '@shared/validation'
import fs from 'fs'
import path from 'path'
import { app } from 'electron'

export function registerSettingsHandlers(): void {
    ipcMain.handle('settings:get', async () => {
        try {
            const sqlite = getSqlite()

            // Auto-migrate: add columns if missing
            try {
                sqlite.exec('ALTER TABLE settings ADD COLUMN company_cnpj TEXT NOT NULL DEFAULT ""')
            } catch { /* column already exists */ }
            try {
                sqlite.exec('ALTER TABLE settings ADD COLUMN company_representative TEXT NOT NULL DEFAULT ""')
            } catch { /* column already exists */ }

            const row = sqlite.prepare('SELECT * FROM settings WHERE id = 1').get() as any
            if (!row) return null

            let pdfFolder = row.pdf_output_folder
            if (!pdfFolder) {
                pdfFolder = path.join(app.getPath('documents'), 'NotasServico')
            }

            return {
                id: row.id,
                companyName: row.company_name || '',
                companyLogo: row.company_logo || null,
                companyAddress: row.company_address || '',
                companyInstagram: row.company_instagram || '',
                companyPhones: row.company_phones || '',
                companyCnpj: row.company_cnpj || '',
                companyRepresentative: row.company_representative || '',
                pdfOutputFolder: pdfFolder,
                accessoriesVestido: JSON.parse(row.accessories_vestido || '[]'),
                accessoriesTerno: JSON.parse(row.accessories_terno || '[]'),
                paymentMethodOptions: JSON.parse(row.payment_method_options || '[]'),
                noteNumberSequence: row.note_number_sequence || 1
            } as Settings
        } catch (error: any) {
            console.error('Error in settings:get:', error)
            throw new Error(error.message || 'Erro ao carregar configurações')
        }
    })

    ipcMain.handle('settings:update', async (_event, data: SettingsInput) => {
        try {
            const validated = settingsSchema.parse(data)
            const sqlite = getSqlite()

            sqlite
                .prepare(
                    `UPDATE settings SET
                company_name = ?,
                company_logo = ?,
                company_address = ?,
                company_instagram = ?,
                company_phones = ?,
                company_cnpj = ?,
                company_representative = ?,
                pdf_output_folder = ?,
                accessories_vestido = ?,
                accessories_terno = ?,
                payment_method_options = ?,
                note_number_sequence = ?
            WHERE id = 1`
                )
                .run(
                    validated.companyName,
                    validated.companyLogo,
                    validated.companyAddress,
                    validated.companyInstagram,
                    validated.companyPhones,
                    validated.companyCnpj,
                    validated.companyRepresentative,
                    validated.pdfOutputFolder,
                    JSON.stringify(validated.accessoriesVestido),
                    JSON.stringify(validated.accessoriesTerno),
                    JSON.stringify(validated.paymentMethodOptions),
                    validated.noteNumberSequence
                )

            return { id: 1, ...validated } as Settings
        } catch (error: any) {
            console.error('Error in settings:update:', error)
            if (error.issues) {
                const messages = error.issues.map((i: any) => i.message).join(', ')
                throw new Error(`Validação: ${messages}`)
            }
            throw new Error(error.message || 'Erro ao salvar configurações')
        }
    })

    ipcMain.handle('settings:selectFolder', async () => {
        try {
            const win = BrowserWindow.getFocusedWindow()
            if (!win) return null
            const result = await dialog.showOpenDialog(win, {
                properties: ['openDirectory'],
                title: 'Selecionar pasta de saída dos PDFs'
            })
            if (result.canceled || !result.filePaths[0]) return null
            return result.filePaths[0]
        } catch (error: any) {
            console.error('Error in settings:selectFolder:', error)
            throw new Error(error.message || 'Erro ao selecionar pasta')
        }
    })

    ipcMain.handle('settings:selectLogo', async () => {
        try {
            const win = BrowserWindow.getFocusedWindow()
            if (!win) return null
            const result = await dialog.showOpenDialog(win, {
                properties: ['openFile'],
                title: 'Selecionar logo da empresa',
                filters: [{ name: 'Imagens', extensions: ['png', 'jpg', 'jpeg', 'svg', 'webp'] }]
            })
            if (result.canceled || !result.filePaths[0]) return null
            const src = result.filePaths[0]
            const ext = path.extname(src)
            const dest = path.join(app.getPath('userData'), `company-logo${ext}`)
            fs.copyFileSync(src, dest)
            return dest
        } catch (error: any) {
            console.error('Error in settings:selectLogo:', error)
            throw new Error(error.message || 'Erro ao selecionar logo')
        }
    })
}
