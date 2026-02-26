import { ipcMain } from 'electron'
import { getDb } from '../database'
import { clients, notes } from '@shared/schema'
import { eq, like, or } from 'drizzle-orm'
import { clientSchema } from '@shared/validation'
import type { ClientInput } from '@shared/types'
import { logger } from '../logger'

export function registerClientHandlers(): void {
    ipcMain.handle('clients:list', async (_event, search?: string) => {
        return logger.timeAsync('CLIENT_SELECT', async () => {
            logger.info('clients:list', { search: search || 'all' })
            const db = getDb()

            if (search && search.trim()) {
                const term = `%${search.trim()}%`
                const result = db
                    .select()
                    .from(clients)
                    .where(or(like(clients.name, term), like(clients.cpf, term), like(clients.phone, term)))
                    .orderBy(clients.name)
                    .all()
                logger.info('clients:list:search_result', { count: result.length, search: term })
                return result
            }

            const result = db.select().from(clients).orderBy(clients.name).all()
            logger.info('clients:list:all_result', { count: result.length })
            return result
        })
    })

    ipcMain.handle('clients:get', async (_event, id: number) => {
        return logger.timeAsync('CLIENT_SELECT_BY_ID', async () => {
            logger.info('clients:get', { id })
            const db = getDb()
            const result = db.select().from(clients).where(eq(clients.id, id)).all()
            const client = result[0] || null
            logger.info('clients:get:result', { id, found: !!client })
            return client
        })
    })

    ipcMain.handle('clients:create', async (_event, data: ClientInput) => {
        return logger.timeAsync('CLIENT_INSERT', async () => {
            logger.info('clients:create', {
                data: {
                    name: data.name,
                    cpf: data.cpf?.slice(0, 3) + '***', // Mask CPF for privacy
                    phone: data.phone?.slice(0, 3) + '***',
                    city: data.city
                }
            })

            const validated = clientSchema.parse(data)
            logger.debug('clients:create:validated', { validated: { name: validated.name } })

            const db = getDb()
            const result = db
                .insert(clients)
                .values({
                    ...validated,
                    createdAt: new Date().toISOString()
                })
                .returning()
                .all()

            logger.info('clients:create:success', { id: result[0].id, name: result[0].name })
            return result[0]
        })
    })

    ipcMain.handle('clients:update', async (_event, id: number, data: ClientInput) => {
        return logger.timeAsync('CLIENT_UPDATE', async () => {
            logger.info('clients:update', {
                id,
                data: {
                    name: data.name,
                    cpf: data.cpf?.slice(0, 3) + '***',
                    phone: data.phone?.slice(0, 3) + '***',
                    city: data.city
                }
            })

            const validated = clientSchema.parse(data)
            const db = getDb()
            const result = db.update(clients).set(validated).where(eq(clients.id, id)).returning().all()

            if (result.length === 0) {
                logger.warn('clients:update:not_found', { id })
                throw new Error('Cliente não encontrado')
            }

            logger.info('clients:update:success', { id, name: result[0].name })
            return result[0]
        })
    })

    ipcMain.handle('clients:delete', async (_event, id: number) => {
        return logger.timeAsync('CLIENT_DELETE', async () => {
            logger.info('clients:delete', { id })
            const db = getDb()

            // Check if client has associated notes
            const associatedNotes = db.select({ id: notes.id })
                .from(notes)
                .where(eq(notes.clientId, id))
                .limit(1)
                .all()

            logger.debug('clients:delete:dependency_check', { id, associatedNotesCount: associatedNotes.length })

            if (associatedNotes.length > 0) {
                logger.warn('clients:delete:blocked_by_dependencies', { id, associatedNotesCount: associatedNotes.length })
                throw new Error('Não é possível excluir cliente que possui notas associadas. Exclua as notas primeiro.')
            }

            // Delete client if no associated notes
            const result = db.delete(clients).where(eq(clients.id, id)).run()

            logger.debug('clients:delete:result', { id, changes: result.changes })

            if (result.changes === 0) {
                logger.warn('clients:delete:not_found', { id })
                throw new Error('Cliente não encontrado ou já foi excluído')
            }

            logger.info('clients:delete:success', { id })
        })
    })
}
