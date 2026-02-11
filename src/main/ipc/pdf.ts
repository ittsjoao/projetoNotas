import { ipcMain, shell, net } from 'electron'

export function registerPdfHandlers(): void {
    ipcMain.handle('pdf:open', async (_event, filePath: string) => {
        try {
            await shell.openPath(filePath)
        } catch (error: any) {
            console.error('Error opening PDF:', error)
            throw new Error('Erro ao abrir PDF')
        }
    })

    ipcMain.handle('pdf:print', async (_event, filePath: string) => {
        try {
            await shell.openPath(filePath)
        } catch (error: any) {
            console.error('Error printing PDF:', error)
            throw new Error('Erro ao imprimir PDF')
        }
    })

    ipcMain.handle('viacep:fetch', async (_event, cep: string) => {
        try {
            const cleanCep = cep.replace(/\D/g, '')
            if (cleanCep.length !== 8) {
                throw new Error('CEP deve ter 8 dígitos')
            }
            const response = await fetch(`https://viacep.com.br/ws/${cleanCep}/json/`)
            const data = await response.json()
            if (data.erro) {
                throw new Error('CEP não encontrado')
            }
            return data
        } catch (error: any) {
            console.error('Error fetching ViaCEP:', error)
            throw new Error(error.message || 'Erro ao buscar CEP')
        }
    })
}
