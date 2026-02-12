import { ipcMain } from 'electron'
import { getDb, getSqlite } from '../database'
import { notes, clients } from '@shared/schema'
import { eq } from 'drizzle-orm'
import type { NoteInput, NoteFilters } from '@shared/types'
import { generatePdf } from '../pdf/generate'

export function registerNoteHandlers(): void {
    ipcMain.handle('notes:list', async (_event, filters?: NoteFilters) => {
        try {
            const sqlite = getSqlite()
            const page = filters?.page || 1
            const limit = filters?.limit || 20
            const offset = (page - 1) * limit

            let baseQuery = `
                FROM notes n
                LEFT JOIN clients c ON n.client_id = c.id
                WHERE 1=1
            `
            const params: any[] = []

            if (filters?.dateFrom) {
                baseQuery += ' AND n.created_at >= ?'
                params.push(filters.dateFrom)
            }
            if (filters?.dateTo) {
                baseQuery += ' AND n.created_at <= ?'
                params.push(filters.dateTo + ' 23:59:59')
            }
            if (filters?.clientId) {
                baseQuery += ' AND n.client_id = ?'
                params.push(filters.clientId)
            }
            if (filters?.type) {
                baseQuery += ' AND n.type = ?'
                params.push(filters.type)
            }
            if (filters?.search) {
                baseQuery += ' AND (c.name LIKE ? OR CAST(n.note_number AS TEXT) LIKE ?)'
                params.push(`%${filters.search}%`, `%${filters.search}%`)
            }

            // Get total count
            const countQuery = `SELECT COUNT(*) as total ${baseQuery}`
            const countResult = sqlite.prepare(countQuery).get(...params) as { total: number }
            const total = countResult.total

            // Get paginated data
            const dataQuery = `
                SELECT n.*, c.name as client_name, c.cpf as client_cpf
                ${baseQuery}
                ORDER BY n.created_at DESC
                LIMIT ? OFFSET ?
            `
            const rows = sqlite.prepare(dataQuery).all(...params, limit, offset) as any[]

            const notes = rows.map((row) => ({
                id: row.id,
                noteNumber: row.note_number,
                year: row.year,
                type: row.type,
                clientId: row.client_id,
                items: JSON.parse(row.items || '[]'),
                accessories: JSON.parse(row.accessories || '[]'),
                paymentMethods: JSON.parse(row.payment_methods || '[]'),
                totalItems: row.total_items,
                totalAccessories: row.total_accessories,
                totalGeneral: row.total_general,
                pdfPath: row.pdf_path,
                contractPdfPath: row.contract_pdf_path,
                createdAt: row.created_at,
                clientName: row.client_name,
                clientCpf: row.client_cpf
            }))

            return { notes, total }
        } catch (error: any) {
            console.error('Error in notes:list:', error)
            throw new Error(error.message || 'Erro ao listar notas')
        }
    })

    ipcMain.handle('notes:create', async (_event, data: NoteInput) => {
        const db = getDb()
        const sqlite = getSqlite()

        try {
            // Get next note number
            const currentYear = new Date().getFullYear()
            const settingsRow = sqlite
                .prepare('SELECT note_number_sequence FROM settings WHERE id = 1')
                .get() as any
            const noteNumber = settingsRow?.note_number_sequence || 1

            // Get client data for PDF
            const clientRow = db.select().from(clients).where(eq(clients.id, data.clientId)).all()[0]
            if (!clientRow) throw new Error('Cliente não encontrado')

            // Get settings for PDF
            const settingsFullRow = sqlite.prepare('SELECT * FROM settings WHERE id = 1').get() as any

            // Create note record first
            const now = new Date().toISOString().replace('T', ' ').substring(0, 19)
            const result = db
                .insert(notes)
                .values({
                    noteNumber,
                    year: currentYear,
                    type: data.type,
                    clientId: data.clientId,
                    items: JSON.stringify(data.items),
                    accessories: JSON.stringify(data.accessories),
                    paymentMethods: JSON.stringify(data.paymentMethods),
                    totalItems: data.totalItems,
                    totalAccessories: data.totalAccessories,
                    totalGeneral: data.totalGeneral,
                    createdAt: now
                })
                .returning()
                .all()

            const note = result[0]

            // Generate PDF
            try {
                const pdfResult = await generatePdf({
                    note: {
                        ...note,
                        items: data.items,
                        accessories: data.accessories,
                        paymentMethods: data.paymentMethods,
                        noteNumber,
                        year: currentYear,
                        type: data.type
                    },
                    client: clientRow,
                    settings: {
                        companyName: settingsFullRow.company_name || 'Empresa',
                        companyLogo: settingsFullRow.company_logo || null,
                        companyAddress: settingsFullRow.company_address || '',
                        companyInstagram: settingsFullRow.company_instagram || '',
                        companyPhones: settingsFullRow.company_phones || '',
                        companyCnpj: settingsFullRow.company_cnpj || '',
                        companyRepresentative: settingsFullRow.company_representative || '',
                        pdfOutputFolder: settingsFullRow.pdf_output_folder || ''
                    },
                    generateContract: data.generateContract,
                    dateFrom: data.dateFrom,
                    dateTo: data.dateTo
                })

                // Update note with PDF paths
                db.update(notes)
                    .set({
                        pdfPath: pdfResult.pdfPath,
                        contractPdfPath: pdfResult.contractPdfPath || null
                    })
                    .where(eq(notes.id, note.id))
                    .run()

                // Increment note number
                sqlite
                    .prepare('UPDATE settings SET note_number_sequence = note_number_sequence + 1 WHERE id = 1')
                    .run()

                return {
                    ...note,
                    items: data.items,
                    accessories: data.accessories,
                    paymentMethods: data.paymentMethods,
                    pdfPath: pdfResult.pdfPath,
                    contractPdfPath: pdfResult.contractPdfPath || null,
                    clientName: clientRow.name,
                    clientCpf: clientRow.cpf
                }
            } catch (pdfError) {
                // Cleanup note if PDF fails
                db.delete(notes).where(eq(notes.id, note.id)).run()
                throw pdfError
            }
        } catch (error: any) {
            console.error('Error in notes:create:', error)
            throw new Error(error.message || 'Erro ao criar nota')
        }
    })

    ipcMain.handle('notes:delete', async (_event, id: number) => {
        try {
            const db = getDb()
            db.delete(notes).where(eq(notes.id, id)).run()
        } catch (error: any) {
            console.error('Error in notes:delete:', error)
            throw new Error(error.message || 'Erro ao excluir nota')
        }
    })

    ipcMain.handle('notes:getNextNumber', async () => {
        try {
            const sqlite = getSqlite()
            const row = sqlite
                .prepare('SELECT note_number_sequence FROM settings WHERE id = 1')
                .get() as any
            return {
                number: row?.note_number_sequence || 1,
                year: new Date().getFullYear()
            }
        } catch (error: any) {
            console.error('Error in notes:getNextNumber:', error)
            throw new Error(error.message || 'Erro ao buscar número da nota')
        }
    })
}
