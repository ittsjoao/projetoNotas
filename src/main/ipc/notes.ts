import { ipcMain } from 'electron'
import { getDb, getSqlite } from '../database'
import { notes, clients, collaborators } from '@shared/schema'
import { eq } from 'drizzle-orm'
import type { NoteInput, NoteFilters } from '@shared/types'
import { generatePdf } from '../pdf/generate'
import { logger } from '../logger'

export function registerNoteHandlers(): void {
    ipcMain.handle('notes:list', async (_event, filters?: NoteFilters) => {
        return logger.timeAsync('NOTES_SELECT', async () => {
            logger.info('notes:list', { filters })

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
                clientCpf: row.client_cpf,
                dateEvent: row.date_event || null,
                dateProva: row.date_prova || null
            }))

            logger.info('notes:list:result', { notesCount: notes.length, total, page: filters?.page || 1 })
            return { notes, total }
        } catch (error: any) {
            logger.error('notes:list:error', { error: error.message, filters })
            throw new Error(error.message || 'Erro ao listar notas')
        }
        })
    })

    ipcMain.handle('notes:create', async (_event, data: NoteInput) => {
        return logger.timeAsync('NOTE_INSERT', async () => {
            logger.info('notes:create', {
                type: data.type,
                clientId: data.clientId,
                totalGeneral: data.totalGeneral,
                generateContract: data.generateContract,
                itemsCount: data.items?.length || 0,
                accessoriesCount: data.accessories?.filter(a => a.checked)?.length || 0
            })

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

            // Get collaborator name if provided
            let collaboratorName: string | undefined
            if (data.collaboratorId) {
                const collaboratorRow = db.select().from(collaborators).where(eq(collaborators.id, data.collaboratorId)).all()[0]
                collaboratorName = collaboratorRow?.name
            }

            // Get settings for PDF
            const settingsFullRow = sqlite.prepare('SELECT * FROM settings WHERE id = 1').get() as any

            // Create note record first
            const now = new Date().toLocaleString('sv-SE').replace('T', ' ').substring(0, 19)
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
                    collaboratorId: data.collaboratorId || null,
                    createdAt: now,
                    dateEvent: data.dateEvent || null,
                    dateProva: data.dateProva || null,
                    dateFrom: data.dateFrom || null,
                    dateTo: data.dateTo || null
                })
                .returning()
                .all()

            const note = result[0]

            // Generate PDF
            try {
                // Parse company_phones from raw DB row (stored as JSON string)
                let companyPhones: string[] = []
                try {
                    const p = settingsFullRow.company_phones
                    if (p?.startsWith('[')) companyPhones = JSON.parse(p)
                    else if (p) companyPhones = [p]
                } catch { /* ignore */ }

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
                        companyPhones,
                        companyCnpj: settingsFullRow.company_cnpj || '',
                        companyRepresentative: settingsFullRow.company_representative || '',
                        pdfOutputFolder: settingsFullRow.pdf_output_folder || ''
                    },
                    generateContract: data.generateContract,
                    dateFrom: data.dateFrom,
                    dateTo: data.dateTo,
                    dateEvent: data.dateEvent,
                    dateProva: data.dateProva,
                    collaboratorName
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

                const result = {
                    ...note,
                    items: data.items,
                    accessories: data.accessories,
                    paymentMethods: data.paymentMethods,
                    pdfPath: pdfResult.pdfPath,
                    contractPdfPath: pdfResult.contractPdfPath || null,
                    clientName: clientRow.name,
                    clientCpf: clientRow.cpf
                }

                logger.info('notes:create:success', {
                    id: note.id,
                    noteNumber: note.noteNumber,
                    year: note.year,
                    type: note.type,
                    clientName: clientRow.name,
                    totalGeneral: note.totalGeneral,
                    pdfGenerated: !!pdfResult.pdfPath,
                    contractGenerated: !!pdfResult.contractPdfPath
                })

                return result
            } catch (pdfError) {
                logger.error('notes:create:pdf_error', { error: pdfError.message, noteId: note.id })
                // Cleanup note if PDF fails
                db.delete(notes).where(eq(notes.id, note.id)).run()
                logger.info('notes:create:cleanup', { noteId: note.id })
                throw pdfError
            }
        } catch (error: any) {
            logger.error('notes:create:error', { error: error.message, data: { type: data.type, clientId: data.clientId } })
            throw new Error(error.message || 'Erro ao criar nota')
        }
        })
    })

    ipcMain.handle('notes:regeneratePdf', async (_event, noteId: number) => {
        return logger.timeAsync('NOTE_REGENERATE_PDF', async () => {
            logger.info('notes:regeneratePdf', { noteId })
            const db = getDb()
            const sqlite = getSqlite()

            const noteRow = sqlite.prepare('SELECT * FROM notes WHERE id = ?').get(noteId) as any
            if (!noteRow) throw new Error('Nota não encontrada')

            const clientRow = db.select().from(clients).where(eq(clients.id, noteRow.client_id)).all()[0]
            if (!clientRow) throw new Error('Cliente não encontrado')

            let collaboratorName: string | undefined
            if (noteRow.collaborator_id) {
                const collabRow = db.select().from(collaborators).where(eq(collaborators.id, noteRow.collaborator_id)).all()[0]
                collaboratorName = collabRow?.name
            }

            const settingsRow = sqlite.prepare('SELECT * FROM settings WHERE id = 1').get() as any

            let companyPhones: string[] = []
            try {
                const p = settingsRow.company_phones
                if (p?.startsWith('[')) companyPhones = JSON.parse(p)
                else if (p) companyPhones = [p]
            } catch { /* ignore */ }

            const pdfResult = await generatePdf({
                note: {
                    id: noteRow.id,
                    noteNumber: noteRow.note_number,
                    year: noteRow.year,
                    type: noteRow.type,
                    items: JSON.parse(noteRow.items || '[]'),
                    accessories: JSON.parse(noteRow.accessories || '[]'),
                    paymentMethods: JSON.parse(noteRow.payment_methods || '[]'),
                    totalItems: noteRow.total_items,
                    totalAccessories: noteRow.total_accessories,
                    totalGeneral: noteRow.total_general,
                    createdAt: noteRow.created_at
                },
                client: clientRow,
                settings: {
                    companyName: settingsRow.company_name || 'Empresa',
                    companyLogo: settingsRow.company_logo || null,
                    companyAddress: settingsRow.company_address || '',
                    companyInstagram: settingsRow.company_instagram || '',
                    companyPhones,
                    companyCnpj: settingsRow.company_cnpj || '',
                    companyRepresentative: settingsRow.company_representative || '',
                    pdfOutputFolder: settingsRow.pdf_output_folder || ''
                },
                generateContract: !!noteRow.contract_pdf_path,
                dateEvent: noteRow.date_event || undefined,
                dateProva: noteRow.date_prova || undefined,
                dateFrom: noteRow.date_from || undefined,
                dateTo: noteRow.date_to || undefined,
                collaboratorName
            })

            db.update(notes)
                .set({
                    pdfPath: pdfResult.pdfPath,
                    contractPdfPath: pdfResult.contractPdfPath || null
                })
                .where(eq(notes.id, noteId))
                .run()

            logger.info('notes:regeneratePdf:success', { noteId, pdfPath: pdfResult.pdfPath })
            return pdfResult
        })
    })

    ipcMain.handle('notes:delete', async (_event, id: number) => {
        return logger.timeAsync('NOTE_DELETE', async () => {
            logger.info('notes:delete', { id })
            const db = getDb()

            // Delete note and check if it existed
            const result = db.delete(notes).where(eq(notes.id, id)).run()

            logger.debug('notes:delete:result', { id, changes: result.changes })

            if (result.changes === 0) {
                logger.warn('notes:delete:not_found', { id })
                throw new Error('Nota não encontrada ou já foi excluída')
            }

            logger.info('notes:delete:success', { id })
        })
    })

    ipcMain.handle('notes:getNextNumber', async () => {
        return logger.timeAsync('NOTES_GET_NEXT_NUMBER', async () => {
            logger.debug('notes:getNextNumber', {})
            const sqlite = getSqlite()
            const row = sqlite
                .prepare('SELECT note_number_sequence FROM settings WHERE id = 1')
                .get() as any

            const result = {
                number: row?.note_number_sequence || 1,
                year: new Date().getFullYear()
            }

            logger.debug('notes:getNextNumber:result', result)
            return result
        })
    })
}
