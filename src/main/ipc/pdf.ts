import { ipcMain, shell, net } from 'electron'
import { logger } from '../logger'

export function registerPdfHandlers(): void {
    ipcMain.handle('pdf:open', async (_event, filePath: string) => {
        return logger.timeAsync('PDF_OPEN', async () => {
            logger.info('pdf:open', { filePath })
            const error = await shell.openPath(filePath)
            if (error) {
                logger.error('pdf:open:error', { filePath, error })
                throw new Error(`Erro ao abrir PDF: ${error}`)
            }
            logger.info('pdf:open:success', { filePath })
        })
    })

    ipcMain.handle('pdf:print', async (_event, filePath: string) => {
        return logger.timeAsync('PDF_PRINT', async () => {
            logger.info('pdf:print', { filePath })
            await shell.openPath(filePath)
            logger.info('pdf:print:success', { filePath })
        })
    })

    ipcMain.handle('viacep:fetch', async (_event, cep: string) => {
        return logger.timeAsync('VIACEP_FETCH', async () => {
            const cleanCep = cep.replace(/\D/g, '')
            logger.info('viacep:fetch', { cep: cleanCep })

            if (cleanCep.length !== 8) {
                logger.warn('viacep:fetch:invalid_cep', { cep: cleanCep, length: cleanCep.length })
                throw new Error('CEP deve ter 8 dígitos')
            }

            const url = `https://viacep.com.br/ws/${cleanCep}/json/`
            logger.debug('viacep:fetch:requesting', { url })

            const response = await fetch(url)
            const data = await response.json()

            if (data.erro) {
                logger.warn('viacep:fetch:not_found', { cep: cleanCep })
                throw new Error('CEP não encontrado')
            }

            logger.info('viacep:fetch:success', {
                cep: cleanCep,
                city: data.localidade,
                state: data.uf
            })
            return data
        })
    })
}
