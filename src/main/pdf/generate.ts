import React from 'react'
import ReactPDF, {
    Document,
    Page,
    Text,
    View,
    StyleSheet,
    Image
} from '@react-pdf/renderer'
import path from 'path'
import fs from 'fs'
import { app } from 'electron'
import type { NoteItem, NoteAccessory, Client } from '@shared/types'

interface PdfData {
    note: {
        id: number
        noteNumber: number
        year: number
        type: 'vestido' | 'terno'
        items: NoteItem[]
        accessories: NoteAccessory[]
        paymentMethods: string[]
        totalItems: number
        totalAccessories: number
        totalGeneral: number
        createdAt: string
    }
    client: Client
    settings: {
        companyName: string
        companyLogo: string | Buffer | null
        companyAddress: string
        companyInstagram: string
        companyPhones: string
        companyCnpj: string
        companyRepresentative: string
        pdfOutputFolder: string
    }
    generateContract: boolean
    dateFrom?: string
    dateTo?: string
}

// ===================== NOTA STYLES =====================
const noteStyles = StyleSheet.create({
    page: {
        padding: 30,
        fontSize: 10,
        fontFamily: 'Helvetica'
    },
    header: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 15,
        borderBottomWidth: 2,
        borderBottomColor: '#333',
        borderBottomStyle: 'solid',
        paddingBottom: 10
    },
    logo: { width: 80, height: 80 },
    companyInfo: { textAlign: 'right', flex: 1, marginLeft: 15 },
    companyName: { fontSize: 16, fontFamily: 'Helvetica-Bold', marginBottom: 4 },
    title: {
        fontSize: 12,
        fontFamily: 'Helvetica-Bold',
        textAlign: 'center',
        marginVertical: 12,
        padding: 8,
        backgroundColor: '#f0f0f0'
    },
    sectionTitle: {
        fontSize: 11,
        fontFamily: 'Helvetica-Bold',
        marginTop: 12,
        marginBottom: 6,
        borderBottomWidth: 1,
        borderBottomColor: '#ccc',
        borderBottomStyle: 'solid',
        paddingBottom: 3
    },
    row: { flexDirection: 'row', marginBottom: 2 },
    label: { fontFamily: 'Helvetica-Bold', width: 100 },
    value: { flex: 1 },
    table: { marginTop: 6 },
    tableHeader: {
        flexDirection: 'row',
        backgroundColor: '#333',
        padding: 5,
        fontFamily: 'Helvetica-Bold'
    },
    tableHeaderText: { color: '#fff' },
    tableRow: {
        flexDirection: 'row',
        padding: 5,
        borderBottomWidth: 1,
        borderBottomColor: '#eee',
        borderBottomStyle: 'solid'
    },
    tableRowAlt: {
        flexDirection: 'row',
        padding: 5,
        borderBottomWidth: 1,
        borderBottomColor: '#eee',
        borderBottomStyle: 'solid',
        backgroundColor: '#f9f9f9'
    },
    col1: { flex: 3 },
    col2: { flex: 1, textAlign: 'center' },
    col3: { flex: 1, textAlign: 'right' },
    col4: { flex: 1, textAlign: 'right' },
    accessoriesGrid: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 4 },
    accessoryItem: {
        width: '33%',
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 3,
        paddingRight: 5
    },
    checkbox: {
        width: 10, height: 10, borderWidth: 1, borderColor: '#333', borderStyle: 'solid',
        marginRight: 5, textAlign: 'center', fontSize: 7
    },
    checkboxChecked: {
        width: 10, height: 10, borderWidth: 1, borderColor: '#333', borderStyle: 'solid',
        backgroundColor: '#333', marginRight: 5, textAlign: 'center', fontSize: 7, color: '#fff'
    },
    totals: { marginTop: 10, alignItems: 'flex-end' },
    totalRow: { flexDirection: 'row', justifyContent: 'flex-end', marginBottom: 3, width: 250 },
    totalLabel: { flex: 1, textAlign: 'right', paddingRight: 10 },
    totalValue: { width: 100, textAlign: 'right', fontFamily: 'Helvetica-Bold' },
    totalGeneral: {
        flexDirection: 'row', justifyContent: 'flex-end',
        borderTopWidth: 2, borderTopColor: '#333', borderTopStyle: 'solid',
        paddingTop: 5, marginTop: 3, width: 250
    },
    totalGeneralLabel: { flex: 1, textAlign: 'right', paddingRight: 10, fontSize: 12 },
    totalGeneralValue: { width: 100, textAlign: 'right', fontFamily: 'Helvetica-Bold', fontSize: 12 },
    paymentSection: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 4 },
    paymentItem: { flexDirection: 'row', alignItems: 'center', marginRight: 15, marginBottom: 3 },
    signatures: { flexDirection: 'row', justifyContent: 'space-around', marginTop: 50 },
    signatureBlock: { alignItems: 'center', width: 200 },
    signatureLine: {
        borderTopWidth: 1, borderTopColor: '#333', borderTopStyle: 'solid',
        width: '100%', marginBottom: 4
    },
    footer: {
        position: 'absolute', bottom: 20, left: 30, right: 30,
        textAlign: 'center', fontSize: 8, color: '#666',
        borderTopWidth: 1, borderTopColor: '#ccc', borderTopStyle: 'solid', paddingTop: 8
    },
    noteInfo: {
        flexDirection: 'row', justifyContent: 'space-between',
        marginBottom: 8, fontSize: 9, color: '#666'
    },
    signatureLabel: { fontSize: 8 }
})

// ===================== CONTRATO =====================
const contractStyles = StyleSheet.create({
    page: { padding: 60, marginTop: 20, marginBottom: 20, fontSize: 12, fontFamily: 'Helvetica', lineHeight: 1.6 },
    title: {
        fontSize: 14, fontFamily: 'Helvetica-Bold', textAlign: 'center',
        marginBottom: 10
    },
    subtitle: {
        fontSize: 16, fontFamily: 'Helvetica-Bold', textAlign: 'center',
        marginBottom: 30
    },
    paragraph: { marginBottom: 10, textAlign: 'justify' },
    bold: { fontFamily: 'Helvetica-Bold' },
    signatureArea: { marginTop: 50 },
    signatureBlock: { alignItems: 'center', width: 250 },
    signatureLine: {
        borderTopWidth: 1, borderTopColor: '#333', borderTopStyle: 'solid',
        width: '100%', marginBottom: 4, marginTop: 40
    },
    signatureRow: { flexDirection: 'row', justifyContent: 'space-around', marginTop: 20 },
    dateSection: { marginTop: 30, textAlign: 'center' },
    footer: {
        position: 'absolute', bottom: 30, left: 60, right: 60,
        alignItems: 'center', justifyContent: 'center'
    },
    footerLogo: { width: 50, height: 50, objectFit: 'contain', opacity: 0.8, marginBottom: 20 },
    watermarkContainer: {
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        justifyContent: 'center',
        alignItems: 'center',
        zIndex: -1
    },
    watermarkText: {
        fontSize: 60,
        color: '#eaeaeb',

        transform: 'rotate(-45deg)',
        fontFamily: 'Helvetica-Bold'
    }
})

// ===================== HELPERS =====================
function formatCurrency(v: number): string {
    return v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

function formatCpf(cpf: string): string {
    const digits = cpf.replace(/\D/g, '')
    return digits.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4')
}

function formatDate(d: string): string {
    if (!d) return '___/___/______'
    const date = new Date(d)
    return date.toLocaleDateString('pt-BR')
}

// ===================== NOTA DOCUMENT =====================
function NoteDocument({ note, client, settings }: PdfData): React.ReactElement {
    const typeLabel = note.type === 'vestido' ? 'Vestidos' : 'Ternos'

    return React.createElement(
        Document, null,
        React.createElement(
            Page, { size: 'A4', style: noteStyles.page },

            // Header
            React.createElement(View, { style: noteStyles.header },
                settings.companyLogo
                    ? React.createElement(Image, { style: noteStyles.logo, src: settings.companyLogo })
                    : null,
                React.createElement(View, { style: noteStyles.companyInfo },
                    React.createElement(Text, { style: noteStyles.companyName }, settings.companyName),
                    React.createElement(Text, null, settings.companyAddress),
                    settings.companyPhones ? React.createElement(Text, null, `Tel: ${settings.companyPhones}`) : null,
                    settings.companyInstagram ? React.createElement(Text, null, `Instagram: ${settings.companyInstagram}`) : null
                )
            ),

            // Note info
            React.createElement(View, { style: noteStyles.noteInfo },
                React.createElement(Text, null, `Nota n\u00ba ${note.noteNumber}/${note.year}`),
                React.createElement(Text, null, `Data: ${new Date(note.createdAt).toLocaleDateString('pt-BR')}`)
            ),

            // Title
            React.createElement(Text, { style: noteStyles.title }, `NOTA DE SERVI\u00c7O - ${typeLabel.toUpperCase()}`),

            // Client data
            React.createElement(Text, { style: noteStyles.sectionTitle }, 'DADOS DO CLIENTE'),
            React.createElement(View, null,
                React.createElement(View, { style: noteStyles.row },
                    React.createElement(Text, { style: noteStyles.label }, 'Nome:'),
                    React.createElement(Text, { style: noteStyles.value }, client.name)
                ),
                React.createElement(View, { style: noteStyles.row },
                    React.createElement(Text, { style: noteStyles.label }, 'CPF:'),
                    React.createElement(Text, { style: noteStyles.value }, formatCpf(client.cpf))
                ),
                React.createElement(View, { style: noteStyles.row },
                    React.createElement(Text, { style: noteStyles.label }, 'Endere\u00e7o:'),
                    React.createElement(Text, { style: noteStyles.value },
                        `${client.street}, ${client.number}${client.complement ? ` - ${client.complement}` : ''}, ${client.neighborhood}, ${client.city}/${client.state} - CEP: ${client.zip}`
                    )
                ),
                React.createElement(View, { style: noteStyles.row },
                    React.createElement(Text, { style: noteStyles.label }, 'Telefone:'),
                    React.createElement(Text, { style: noteStyles.value }, client.phone)
                ),
                client.email ? React.createElement(View, { style: noteStyles.row },
                    React.createElement(Text, { style: noteStyles.label }, 'Email:'),
                    React.createElement(Text, { style: noteStyles.value }, client.email)
                ) : null
            ),

            // Items table
            React.createElement(Text, { style: noteStyles.sectionTitle }, 'ITENS'),
            React.createElement(View, { style: noteStyles.table },
                React.createElement(View, { style: noteStyles.tableHeader },
                    React.createElement(Text, { style: { ...noteStyles.col1, ...noteStyles.tableHeaderText } }, 'Descri\u00e7\u00e3o'),
                    React.createElement(Text, { style: { ...noteStyles.col2, ...noteStyles.tableHeaderText } }, 'Qtd'),
                    React.createElement(Text, { style: { ...noteStyles.col3, ...noteStyles.tableHeaderText } }, 'Vlr.Unit.'),
                    React.createElement(Text, { style: { ...noteStyles.col4, ...noteStyles.tableHeaderText } }, 'Subtotal')
                ),
                ...note.items.map((item, i) =>
                    React.createElement(View, { style: i % 2 === 0 ? noteStyles.tableRow : noteStyles.tableRowAlt, key: String(i) },
                        React.createElement(Text, { style: noteStyles.col1 }, item.description),
                        React.createElement(Text, { style: noteStyles.col2 }, String(item.quantity)),
                        React.createElement(Text, { style: noteStyles.col3 }, formatCurrency(item.unitPrice)),
                        React.createElement(Text, { style: noteStyles.col4 }, formatCurrency(item.subtotal))
                    )
                )
            ),

            // Accessories
            React.createElement(Text, { style: noteStyles.sectionTitle }, 'ACESS\u00d3RIOS'),
            React.createElement(View, { style: noteStyles.accessoriesGrid },
                ...note.accessories.map((acc, i) =>
                    React.createElement(View, { style: noteStyles.accessoryItem, key: String(i) },
                        React.createElement(Text, { style: acc.checked ? noteStyles.checkboxChecked : noteStyles.checkbox }, acc.checked ? 'X' : ' '),
                        React.createElement(Text, null, `${acc.name}${acc.checked && acc.price > 0 ? ` (${formatCurrency(acc.price)})` : ''}`)
                    )
                )
            ),

            // Totals
            React.createElement(View, { style: noteStyles.totals },
                React.createElement(View, { style: noteStyles.totalRow },
                    React.createElement(Text, { style: noteStyles.totalLabel }, 'Total Itens:'),
                    React.createElement(Text, { style: noteStyles.totalValue }, formatCurrency(note.totalItems))
                ),
                React.createElement(View, { style: noteStyles.totalRow },
                    React.createElement(Text, { style: noteStyles.totalLabel }, 'Total Acess\u00f3rios:'),
                    React.createElement(Text, { style: noteStyles.totalValue }, formatCurrency(note.totalAccessories))
                ),
                React.createElement(View, { style: noteStyles.totalGeneral },
                    React.createElement(Text, { style: noteStyles.totalGeneralLabel }, 'TOTAL GERAL:'),
                    React.createElement(Text, { style: noteStyles.totalGeneralValue }, formatCurrency(note.totalGeneral))
                )
            ),

            // Payment methods
            React.createElement(Text, { style: noteStyles.sectionTitle }, 'FORMA DE PAGAMENTO'),
            React.createElement(View, { style: noteStyles.paymentSection },
                ...note.paymentMethods.map((pm, i) =>
                    React.createElement(View, { style: noteStyles.paymentItem, key: String(i) },
                        React.createElement(Text, { style: noteStyles.checkboxChecked }, 'X'),
                        React.createElement(Text, null, ` ${pm}`)
                    )
                )
            ),

            // Signatures
            React.createElement(View, { style: noteStyles.signatures },
                React.createElement(View, { style: noteStyles.signatureBlock },
                    React.createElement(View, { style: noteStyles.signatureLine }),
                    React.createElement(Text, null, 'Contratante'),
                    React.createElement(Text, { style: noteStyles.signatureLabel }, client.name)
                ),
                React.createElement(View, { style: noteStyles.signatureBlock },
                    React.createElement(View, { style: noteStyles.signatureLine }),
                    React.createElement(Text, null, 'Contratada'),
                    React.createElement(Text, { style: noteStyles.signatureLabel }, settings.companyName)
                )
            ),

            // Footer
            React.createElement(View, { style: noteStyles.footer },
                React.createElement(Text, null, settings.companyAddress),
                React.createElement(Text, null,
                    `${settings.companyPhones}${settings.companyInstagram ? ` | ${settings.companyInstagram}` : ''}`)
            )
        )
    )
}

// ===================== CONTRATO DOCUMENT =====================
function ContractDocumentPdf({ note, client, settings, dateFrom, dateTo }: PdfData): React.ReactElement {
    const typeLabel = note.type === 'vestido'
        ? 'Vestidos'
        : 'Ternos'

    const itemDescriptions = note.items.map(i => i.description).join(', ')
    const checkedAccessories = note.accessories.filter(a => a.checked).map(a => a.name).join(', ')
    const totalValue = formatCurrency(note.totalGeneral)

    const dateFromStr = dateFrom ? formatDate(dateFrom) : '___/___/______'
    const dateToStr = dateTo ? formatDate(dateTo) : '___/___/______'

    const clientAddress = `${client.street}, ${client.number}${client.complement ? ` - ${client.complement}` : ''}, ${client.neighborhood}, ${client.city}/${client.state}`

    return React.createElement(
        Document, null,
        React.createElement(
            Page, { size: 'A4', style: contractStyles.page },

            // Watermark (Fixed on every page)
            React.createElement(View, { style: contractStyles.watermarkContainer, fixed: true },
                React.createElement(Text, { style: contractStyles.watermarkText }, settings.companyName.toUpperCase())
            ),

            // Title
            React.createElement(Text, { style: contractStyles.title },
                `Instrumento Particular de Loca\u00e7\u00e3o de ${typeLabel}`
            ),
            React.createElement(Text, { style: contractStyles.subtitle }, settings.companyName),

            // Intro paragraph
            React.createElement(Text, { style: contractStyles.paragraph },
                `${settings.companyName}${settings.companyCnpj ? `, CNPJ ${settings.companyCnpj}` : ''}, neste ato representado por ${settings.companyRepresentative || '________________________________'}, e ${client.name}, CPF ${formatCpf(client.cpf)}, residente no endere\u00e7o: ${clientAddress}, resolvem celebrar o presente contrato de loca\u00e7\u00e3o com as cl\u00e1usulas e condi\u00e7\u00f5es seguintes:`
            ),

            // Clause 1
            React.createElement(Text, { style: contractStyles.paragraph },
                `Cl\u00e1usula primeira: Constitui objeto deste contrato o aluguel ${note.type === 'vestido' ? 'do vestido' : 'do terno'} ${itemDescriptions || '________________________________'}${checkedAccessories ? `, e/ou acess\u00f3rios ${checkedAccessories}` : ''}, no valor de ${totalValue}, do dia ${dateFromStr} ao dia ${dateToStr}.`
            ),

            // Clause 2
            React.createElement(Text, { style: contractStyles.paragraph },
                `Cl\u00e1usula segunda: A ${settings.companyName} se compromete a entregar ${note.type === 'vestido' ? 'o vestido lavado e passado' : 'o terno limpo e passado'} e em perfeito estado de conserva\u00e7\u00e3o e uso, na data constante da cl\u00e1usula primeira.`
            ),
            React.createElement(Text, { style: contractStyles.paragraph },
                `Par\u00e1grafo primeiro: No momento da entrega, ${note.type === 'vestido' ? 'a locat\u00e1ria' : 'o locat\u00e1rio'} declara ter vistoriado e recebido a(s) pe\u00e7a(s) em perfeitas condi\u00e7\u00f5es.`
            ),

            // Clause 3
            React.createElement(Text, { style: contractStyles.paragraph },
                `Cl\u00e1usula terceira: ${note.type === 'vestido' ? 'O vestido' : 'O terno'} e/ou acess\u00f3rios dever\u00e1(r\u00e3o) ser devolvido(s) em data acordada com ${note.type === 'vestido' ? 'a locat\u00e1ria' : 'o locat\u00e1rio'} nas mesmas condi\u00e7\u00f5es de conserva\u00e7\u00e3o em que foi entregue. A ${settings.companyName} se compromete ao transporte da entrega e a devolu\u00e7\u00e3o dos mesmos mediante pagamento do frete, conforme o endere\u00e7o ${note.type === 'vestido' ? 'da locat\u00e1ria' : 'do locat\u00e1rio'}.`
            ),
            React.createElement(Text, { style: contractStyles.paragraph },
                `Par\u00e1grafo primeiro: Em caso da n\u00e3o devolu\u00e7\u00e3o ${note.type === 'vestido' ? 'do vestido' : 'do terno'} e/ou acess\u00f3rios na data determinada, ser\u00e1 cobrada uma taxa (20% do valor do aluguel) por dia de atraso.`
            ),
            React.createElement(Text, { style: contractStyles.paragraph },
                `Par\u00e1grafo segundo: Se houver dano repar\u00e1vel na devolu\u00e7\u00e3o ${note.type === 'vestido' ? 'do vestido' : 'do terno'} e/ou acess\u00f3rios, ${note.type === 'vestido' ? 'a locat\u00e1ria' : 'o locat\u00e1rio'} dever\u00e1 pagar o valor do reparo, a ser realizado por empresa escolhida pela Locadora, conforme nota fiscal ou or\u00e7amento apresentado.`
            ),
            React.createElement(Text, { style: contractStyles.paragraph },
                `Par\u00e1grafo terceiro: Em caso de dano irrepar\u00e1vel ou perda na devolu\u00e7\u00e3o ${note.type === 'vestido' ? 'do vestido' : 'do terno'} e/ou acess\u00f3rios, ${note.type === 'vestido' ? 'a locat\u00e1ria' : 'o locat\u00e1rio'} dever\u00e1 pagar o valor referente aos mesmos.`
            ),

            // Clause 4
            React.createElement(Text, { style: contractStyles.paragraph },
                `Cl\u00e1usula Quarta: A n\u00e3o devolu\u00e7\u00e3o no prazo de 10 (dez) dias a contar da data prevista, ${note.type === 'vestido' ? 'do vestido' : 'do terno'} e/ou acess\u00f3rios descritos nesse contrato, ser\u00e1 considerada EXTRAVIO ou ROUBO, sendo que ${note.type === 'vestido' ? 'a Locat\u00e1ria' : 'o Locat\u00e1rio'} ter\u00e1 que pagar 4 (quatro) vezes o valor do aluguel.`
            ),
            React.createElement(Text, { style: contractStyles.paragraph },
                `Par\u00e1grafo primeiro: ${note.type === 'vestido' ? 'A Locat\u00e1ria' : 'O Locat\u00e1rio'} poder\u00e1 fazer reserva antecipada ${note.type === 'vestido' ? 'do vestido' : 'do terno'} e/ou acess\u00f3rios mediante o pagamento antecipado de 50% do valor total do aluguel e assinatura do presente instrumento.`
            ),
            React.createElement(Text, { style: contractStyles.paragraph },
                `Par\u00e1grafo segundo: O valor referente \u00e0 reserva n\u00e3o ser\u00e1 devolvido sob qualquer hip\u00f3tese, mesmo em caso de cancelamento do contrato.`
            ),
            React.createElement(Text, { style: contractStyles.paragraph },
                `Par\u00e1grafo terceiro: Em caso de cancelamento de reserva ${note.type === 'vestido' ? 'a locat\u00e1ria' : 'o locat\u00e1rio'} tem direito a ficar com um cr\u00e9dito referente ao valor pago, para ser usado em uma outra oportunidade.`
            ),

            // Clause 5
            React.createElement(Text, { style: contractStyles.paragraph },
                `Cl\u00e1usula Quinta: As partes elegem o Foro da Comarca de Belo Horizonte/Minas Gerais, como o competente para dirimir quaisquer controv\u00e9rsias decorrentes do presente contrato, \u00e0 exclus\u00e3o de qualquer outro, por mais privilegiado que seja.`
            ),
            React.createElement(Text, { style: contractStyles.paragraph },
                `E por estarem justos e acordados, firmam o presente contrato em 02 (duas) vias de igual teor e forma.`
            ),

            // Date
            React.createElement(Text, { style: contractStyles.dateSection },
                `${settings.companyAddress || '________________________________'}, ______ de ____________________ de ${new Date().getFullYear()}.`
            ),

            // Signatures
            React.createElement(Text, null, `Assinatura ${note.type === 'vestido' ? 'Locat\u00e1ria' : 'Locat\u00e1rio'}`),

            // Footer with Logo (Fixed on every page)
            (settings.companyLogo
                ? React.createElement(View, { style: contractStyles.footer, fixed: true },
                    React.createElement(Image, {
                        style: contractStyles.footerLogo,
                        src: settings.companyLogo
                    })
                )
                : null)
        )
    )
}

// ===================== PDF GENERATION =====================
export async function generatePdf(
    data: PdfData
): Promise<{ pdfPath: string; contractPdfPath?: string }> {
    const outputFolder =
        data.settings.pdfOutputFolder || path.join(app.getPath('documents'), 'NotasServico')

    if (!fs.existsSync(outputFolder)) {
        fs.mkdirSync(outputFolder, { recursive: true })
    }

    const baseName = `nota_${data.note.noteNumber}_${data.note.year}`
    const pdfPath = path.join(outputFolder, `${baseName}.pdf`)

    // Read logo to buffer to avoid path issues in react-pdf
    let logoBuffer: Buffer | null = null
    if (data.settings.companyLogo && fs.existsSync(data.settings.companyLogo)) {
        try {
            logoBuffer = fs.readFileSync(data.settings.companyLogo)
        } catch (e) {
            console.error('Error reading logo file:', e)
        }
    }

    const docProps = {
        ...data,
        settings: {
            ...data.settings,
            companyLogo: logoBuffer || null
        }
    }

    // Generate NOTA PDF
    const noteDoc = React.createElement(NoteDocument, docProps) as unknown as React.ReactElement
    await ReactPDF.renderToFile(noteDoc as any, pdfPath)

    let contractPdfPath: string | undefined

    // Generate CONTRATO PDF (separate document)
    if (data.generateContract) {
        contractPdfPath = path.join(outputFolder, `${baseName}_contrato.pdf`)
        const contractDoc = React.createElement(ContractDocumentPdf, docProps) as unknown as React.ReactElement
        await ReactPDF.renderToFile(contractDoc as any, contractPdfPath)
    }

    return { pdfPath, contractPdfPath }
}
