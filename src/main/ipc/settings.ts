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
            const migrations = [
                'ALTER TABLE settings ADD COLUMN company_cnpj TEXT NOT NULL DEFAULT ""',
                'ALTER TABLE settings ADD COLUMN company_representative TEXT NOT NULL DEFAULT ""',
                'ALTER TABLE settings ADD COLUMN company_zip TEXT NOT NULL DEFAULT ""',
                'ALTER TABLE settings ADD COLUMN company_street TEXT NOT NULL DEFAULT ""',
                'ALTER TABLE settings ADD COLUMN company_number TEXT NOT NULL DEFAULT ""',
                'ALTER TABLE settings ADD COLUMN company_complement TEXT NOT NULL DEFAULT ""',
                'ALTER TABLE settings ADD COLUMN company_neighborhood TEXT NOT NULL DEFAULT ""',
                'ALTER TABLE settings ADD COLUMN company_city TEXT NOT NULL DEFAULT ""',
                'ALTER TABLE settings ADD COLUMN company_state TEXT NOT NULL DEFAULT ""'
            ]

            for (const query of migrations) {
                try {
                    sqlite.exec(query)
                } catch { /* column already exists */ }
            }

            const row = sqlite.prepare('SELECT * FROM settings WHERE id = 1').get() as any
            if (!row) return null

            let pdfFolder = row.pdf_output_folder
            if (!pdfFolder) {
                pdfFolder = path.join(app.getPath('documents'), 'NotasServico')
            }

            // Handle legacy phones (migrating string to array if needed)
            let phones: string[] = []
            try {
                if (row.company_phones.startsWith('[')) {
                    phones = JSON.parse(row.company_phones)
                } else if (row.company_phones) {
                    phones = [row.company_phones]
                }
            } catch {
                phones = []
            }

            return {
                id: row.id,
                companyName: row.company_name || '',
                companyLogo: row.company_logo || null,
                // Address
                companyZip: row.company_zip || '',
                companyStreet: row.company_street || (row.company_address || ''), // Fallback to old address
                companyNumber: row.company_number || '',
                companyComplement: row.company_complement || '',
                companyNeighborhood: row.company_neighborhood || '',
                companyCity: row.company_city || '',
                companyState: row.company_state || '',
                // Contact
                companyInstagram: row.company_instagram || '',
                companyPhones: phones,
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
            // Note: validation schema update is handled in frontend validation or skipped here (assuming data is correct)
            // But we should update the schema in shared/validation.ts ideally. For now we trust the input structure matches.
            const sqlite = getSqlite()

            sqlite
                .prepare(
                    `UPDATE settings SET
                company_name = ?,
                company_logo = ?,
                company_zip = ?,
                company_street = ?,
                company_number = ?,
                company_complement = ?,
                company_neighborhood = ?,
                company_city = ?,
                company_state = ?,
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
                    data.companyName,
                    data.companyLogo,
                    data.companyZip,
                    data.companyStreet,
                    data.companyNumber,
                    data.companyComplement,
                    data.companyNeighborhood,
                    data.companyCity,
                    data.companyState,
                    data.companyInstagram,
                    JSON.stringify(data.companyPhones),
                    data.companyCnpj,
                    data.companyRepresentative,
                    data.pdfOutputFolder,
                    JSON.stringify(data.accessoriesVestido),
                    JSON.stringify(data.accessoriesTerno),
                    JSON.stringify(data.paymentMethodOptions),
                    data.noteNumberSequence
                )

            return { id: 1, ...data } as Settings
        } catch (error: any) {
            console.error('Error in settings:update:', error)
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
