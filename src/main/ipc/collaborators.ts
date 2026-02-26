import { ipcMain } from 'electron'
import { getDb } from '../database'
import { collaborators, notes } from '@shared/schema'
import { eq } from 'drizzle-orm'
import { collaboratorSchema } from '@shared/validation'
import type { CollaboratorInput } from '@shared/types'
import { logger } from '../logger'

export function registerCollaboratorHandlers(): void {
    ipcMain.handle('collaborators:list', async () => {
        return logger.timeAsync('COLLABORATORS_SELECT', async () => {
            logger.info('collaborators:list', {})
            const db = getDb()
            const result = db.select().from(collaborators).orderBy(collaborators.name).all()
            logger.info('collaborators:list:result', { count: result.length })
            return result
        })
    })

    ipcMain.handle('collaborators:create', async (_event, data: CollaboratorInput) => {
        return logger.timeAsync('COLLABORATOR_INSERT', async () => {
            logger.info('collaborators:create', { name: data.name, age: data.age })

            const validated = collaboratorSchema.parse(data)
            const db = getDb()
            const result = db
                .insert(collaborators)
                .values({
                    ...validated,
                    createdAt: new Date().toISOString()
                })
                .returning()
                .all()

            logger.info('collaborators:create:success', { id: result[0].id, name: result[0].name })
            return result[0]
        })
    })

    ipcMain.handle('collaborators:delete', async (_event, id: number) => {
        return logger.timeAsync('COLLABORATOR_DELETE', async () => {
            logger.info('collaborators:delete', { id })
            const db = getDb()

            // Check if collaborator has associated notes
            const associatedNotes = db.select({ id: notes.id })
                .from(notes)
                .where(eq(notes.collaboratorId, id))
                .limit(1)
                .all()

            if (associatedNotes.length > 0) {
                logger.warn('collaborators:delete:blocked_by_dependencies', { id })
                throw new Error('Não é possível excluir colaborador que possui notas associadas. Exclua as notas primeiro.')
            }

            const result = db.delete(collaborators).where(eq(collaborators.id, id)).run()

            if (result.changes === 0) {
                logger.warn('collaborators:delete:not_found', { id })
                throw new Error('Colaborador não encontrado ou já foi excluído')
            }

            logger.info('collaborators:delete:success', { id })
        })
    })
}
