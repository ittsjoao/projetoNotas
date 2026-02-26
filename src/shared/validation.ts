import { z } from 'zod'

export const clientSchema = z.object({
    name: z.string().min(1, 'Nome é obrigatório'),
    cpf: z
        .string()
        .min(11, 'CPF deve ter 11 dígitos')
        .max(14, 'CPF inválido')
        .transform((v) => v.replace(/\D/g, ''))
        .pipe(z.string().length(11, 'CPF deve ter 11 dígitos')),
    phone: z.string().min(1, 'Telefone é obrigatório'),
    email: z.string().email('Email inválido').nullable().or(z.literal('')).transform(v => v || null),
    street: z.string().min(1, 'Rua é obrigatória'),
    number: z.string().min(1, 'Número é obrigatório'),
    complement: z.string().nullable().transform(v => v || null),
    neighborhood: z.string().min(1, 'Bairro é obrigatório'),
    city: z.string().min(1, 'Cidade é obrigatória'),
    state: z.string().length(2, 'UF deve ter 2 caracteres'),
    zip: z.string().min(1, 'CEP é obrigatório')
})

export const collaboratorSchema = z.object({
    name: z.string().min(1, 'Nome é obrigatório'),
    age: z.number().min(1, 'Idade deve ser maior que 0'),
    cpf: z
        .string()
        .nullable()
        .transform((v) => {
            if (!v || v.trim() === '') return null
            return v.replace(/\D/g, '')
        })
        .pipe(
            z.string().length(11, 'CPF deve ter 11 dígitos').nullable()
        )
})

export const noteItemSchema = z.object({
    description: z.string().min(1, 'Descrição é obrigatória'),
    quantity: z.number().min(1, 'Quantidade mínima é 1'),
    unitPrice: z.number().min(0, 'Preço deve ser positivo'),
    subtotal: z.number()
})

export const noteAccessorySchema = z.object({
    name: z.string(),
    checked: z.boolean(),
    price: z.number().min(0)
})

export const noteSchema = z.object({
    type: z.enum(['vestido', 'terno']),
    clientId: z.number().min(1, 'Selecione um cliente'),
    items: z.array(noteItemSchema).min(1, 'Adicione pelo menos um item'),
    accessories: z.array(noteAccessorySchema),
    paymentMethods: z.array(z.string()).min(1, 'Selecione pelo menos uma forma de pagamento'),
    totalItems: z.number(),
    totalAccessories: z.number(),
    totalGeneral: z.number(),
    generateContract: z.boolean()
})

export const settingsSchema = z.object({
    companyName: z.string().default(''),
    companyLogo: z.string().nullable().default(null),
    companyAddress: z.string().default(''),
    companyInstagram: z.string().default(''),
    companyPhones: z.string().default(''),
    companyCnpj: z.string().default(''),
    companyRepresentative: z.string().default(''),
    pdfOutputFolder: z.string().default(''),
    accessoriesVestido: z.array(z.string()).default([]),
    accessoriesTerno: z.array(z.string()).default([]),
    paymentMethodOptions: z.array(z.string()).default([]),
    noteNumberSequence: z.number().min(1).default(1)
})
