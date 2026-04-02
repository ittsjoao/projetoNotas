// Tipos compartilhados entre main e renderer

export type NoteType = 'vestido' | 'terno'

export interface Collaborator {
    id: number
    name: string
    age: number
    cpf: string | null
    createdAt: string
}

export type CollaboratorInput = Omit<Collaborator, 'id' | 'createdAt'>

export interface Client {
    id: number
    name: string
    cpf: string
    phone: string
    email: string | null
    street: string
    number: string
    complement: string | null
    neighborhood: string
    city: string
    state: string
    zip: string
    createdAt: string
}

export type ClientInput = Omit<Client, 'id' | 'createdAt'>

export interface NoteItem {
    description: string
    quantity: number
    unitPrice: number
    subtotal: number
}

export interface NoteAccessory {
    name: string
    checked: boolean
    price: number
}

export interface Note {
    id: number
    noteNumber: number
    year: number
    type: NoteType
    clientId: number
    items: NoteItem[]
    accessories: NoteAccessory[]
    paymentMethods: string[]
    totalItems: number
    totalAccessories: number
    totalGeneral: number
    collaboratorId: number | null
    pdfPath: string | null
    contractPdfPath: string | null
    dateEvent?: string | null
    dateProva?: string | null
    createdAt: string
    // Joined fields
    clientName?: string
    clientCpf?: string
    collaboratorName?: string
}

export interface NoteInput {
    type: NoteType
    clientId: number
    collaboratorId?: number
    items: NoteItem[]
    accessories: NoteAccessory[]
    paymentMethods: string[]
    totalItems: number
    totalAccessories: number
    totalGeneral: number
    generateContract: boolean
    dateFrom?: string
    dateTo?: string
    dateEvent?: string
    dateProva?: string
}

export interface Settings {
    id: number
    companyName: string
    companyLogo: string | null
    // Address
    companyZip: string
    companyStreet: string
    companyNumber: string
    companyComplement: string
    companyNeighborhood: string
    companyCity: string
    companyState: string
    // Social & Contact
    companyInstagram: string
    companyPhones: string[]
    companyCnpj: string
    companyRepresentative: string
    pdfOutputFolder: string
    accessoriesVestido: string[]
    accessoriesTerno: string[]
    paymentMethodOptions: string[]
    noteNumberSequence: number
}

export type SettingsInput = Omit<Settings, 'id'>

export interface NoteFilters {
    dateFrom?: string
    dateTo?: string
    clientId?: number
    collaboratorId?: number
    type?: NoteType
    search?: string
    page?: number
    limit?: number
}

export interface BackupStatus {
    connected: boolean
    email: string | null
    lastBackup: string | null
    scheduleDays: number
}

// IPC API types
export interface ElectronAPI {
    // Clients
    clientsList: (search?: string) => Promise<Client[]>
    clientsGet: (id: number) => Promise<Client | null>
    clientsCreate: (data: ClientInput) => Promise<Client>
    clientsUpdate: (id: number, data: ClientInput) => Promise<Client>
    clientsDelete: (id: number) => Promise<void>

    // Collaborators
    collaboratorsList: () => Promise<Collaborator[]>
    collaboratorsCreate: (data: CollaboratorInput) => Promise<Collaborator>
    collaboratorsDelete: (id: number) => Promise<void>

    // Notes
    notesList: (filters?: NoteFilters) => Promise<{ notes: Note[]; total: number }>
    notesCreate: (data: NoteInput) => Promise<Note>
    notesDelete: (id: number) => Promise<void>
    notesGetNextNumber: () => Promise<{ number: number; year: number }>
    notesRegeneratePdf: (noteId: number) => Promise<{ pdfPath: string; contractPdfPath?: string }>

    // Settings
    settingsGet: () => Promise<Settings>
    settingsUpdate: (data: SettingsInput) => Promise<Settings>
    settingsSelectFolder: () => Promise<string | null>
    settingsSelectLogo: () => Promise<string | null>

    // PDF
    pdfOpen: (filePath: string) => Promise<void>
    pdfPrint: (filePath: string) => Promise<void>

    // Backup
    backupStatus: () => Promise<BackupStatus>
    backupConnect: () => Promise<string>
    backupDisconnect: () => Promise<void>
    backupUpload: () => Promise<void>
    backupRestore: () => Promise<void>
    backupSetSchedule: (days: number) => Promise<void>

    // ViaCEP
    viaCepFetch: (cep: string) => Promise<any>
}

declare global {
    interface Window {
        api: ElectronAPI
    }
}
