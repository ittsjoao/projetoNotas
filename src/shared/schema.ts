import { sqliteTable, text, integer, real } from 'drizzle-orm/sqlite-core'

export const collaborators = sqliteTable('collaborators', {
    id: integer('id').primaryKey({ autoIncrement: true }),
    name: text('name').notNull(),
    age: integer('age').notNull(),
    cpf: text('cpf'),
    createdAt: text('created_at').notNull().default('CURRENT_TIMESTAMP')
})

export const clients = sqliteTable('clients', {
    id: integer('id').primaryKey({ autoIncrement: true }),
    name: text('name').notNull(),
    cpf: text('cpf').notNull(),
    phone: text('phone').notNull(),
    email: text('email'),
    street: text('street').notNull(),
    number: text('number').notNull(),
    complement: text('complement'),
    neighborhood: text('neighborhood').notNull(),
    city: text('city').notNull(),
    state: text('state').notNull(),
    zip: text('zip').notNull(),
    createdAt: text('created_at').notNull().default('CURRENT_TIMESTAMP')
})

export const notes = sqliteTable('notes', {
    id: integer('id').primaryKey({ autoIncrement: true }),
    noteNumber: integer('note_number').notNull(),
    year: integer('year').notNull(),
    type: text('type').notNull(), // 'vestido' | 'terno'
    clientId: integer('client_id')
        .notNull()
        .references(() => clients.id),
    items: text('items').notNull(), // JSON string
    accessories: text('accessories').notNull(), // JSON string
    paymentMethods: text('payment_methods').notNull(), // JSON string
    totalItems: real('total_items').notNull(),
    totalAccessories: real('total_accessories').notNull(),
    totalGeneral: real('total_general').notNull(),
    collaboratorId: integer('collaborator_id').references(() => collaborators.id),
    pdfPath: text('pdf_path'),
    contractPdfPath: text('contract_pdf_path'),
    dateEvent: text('date_event'),
    dateProva: text('date_prova'),
    dateFrom: text('date_from'),
    dateTo: text('date_to'),
    createdAt: text('created_at').notNull().default('CURRENT_TIMESTAMP')
})

export const settings = sqliteTable('settings', {
    id: integer('id').primaryKey().default(1),
    companyName: text('company_name').notNull().default(''),
    companyLogo: text('company_logo'),
    companyAddress: text('company_address').notNull().default(''),
    companyInstagram: text('company_instagram').notNull().default(''),
    companyPhones: text('company_phones').notNull().default(''),
    pdfOutputFolder: text('pdf_output_folder').notNull().default(''),
    accessoriesVestido: text('accessories_vestido').notNull().default('[]'), // JSON
    accessoriesTerno: text('accessories_terno').notNull().default('[]'), // JSON
    paymentMethodOptions: text('payment_method_options').notNull().default('[]'), // JSON
    noteNumberSequence: integer('note_number_sequence').notNull().default(1)
})
