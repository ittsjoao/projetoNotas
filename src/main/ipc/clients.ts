import { ipcMain } from 'electron'
import { getDb } from '../database'
import { clients } from '@shared/schema'
import { eq, like, or } from 'drizzle-orm'
import { clientSchema } from '@shared/validation'
import type { ClientInput } from '@shared/types'

export function registerClientHandlers(): void {
    ipcMain.handle('clients:list', async (_event, search?: string) => {
        try {
            const db = getDb()
            if (search && search.trim()) {
                const term = `%${search.trim()}%`
                return db
                    .select()
                    .from(clients)
                    .where(or(like(clients.name, term), like(clients.cpf, term), like(clients.phone, term)))
                    .orderBy(clients.name)
                    .all()
            }
            return db.select().from(clients).orderBy(clients.name).all()
        } catch (error: any) {
            console.error('Error in clients:list:', error)
            throw new Error(error.message || 'Erro ao listar clientes')
        }
    })

    ipcMain.handle('clients:get', async (_event, id: number) => {
        try {
            const db = getDb()
            const result = db.select().from(clients).where(eq(clients.id, id)).all()
            return result[0] || null
        } catch (error: any) {
            console.error('Error in clients:get:', error)
            throw new Error(error.message || 'Erro ao buscar cliente')
        }
    })

    ipcMain.handle('clients:create', async (_event, data: ClientInput) => {
        try {
            console.log('Creating client with data:', JSON.stringify(data, null, 2))
            const validated = clientSchema.parse(data)
            console.log('Validated client data:', JSON.stringify(validated, null, 2))

            const db = getDb()
            const result = db
                .insert(clients)
                .values({
                    ...validated,
                    createdAt: new Date().toISOString()
                })
                .returning()
                .all()
            return result[0]
        } catch (error: any) {
            console.error('Erro ao criar cliente:', error)
            throw new Error(error.message || 'Erro ao criar cliente')
        }
    }
    )

    ipcMain.handle('clients:update', async (_event, id: number, data: ClientInput) => {
        try {
            const validated = clientSchema.parse(data)
            const db = getDb()
            const result = db.update(clients).set(validated).where(eq(clients.id, id)).returning().all()
            return result[0]
        } catch (error: any) {
            console.error('Erro ao atualizar cliente:', error)
            throw new Error(error.message || 'Erro ao atualizar cliente')
        }
    })

    ipcMain.handle('clients:delete', async (_event, id: number) => {
        try {
            const db = getDb()
            db.delete(clients).where(eq(clients.id, id)).run()
        } catch (error: any) {
            console.error('Erro ao excluir cliente:', error)
            throw new Error(error.message || 'Erro ao excluir cliente')
        }
    })
}
