import React, { useState, useEffect, useCallback, useMemo } from 'react'
import { Button } from '@renderer/components/ui/button'
import { Input } from '@renderer/components/ui/input'
import { Label } from '@renderer/components/ui/label'
import { Card, CardContent, CardHeader, CardTitle } from '@renderer/components/ui/card'
import { Checkbox } from '@renderer/components/ui/checkbox'
import { Separator } from '@renderer/components/ui/separator'
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue
} from '@renderer/components/ui/select'
import { Plus, Trash2, FileText, Search } from 'lucide-react'
import type { Client, Collaborator, Settings, NoteItem, NoteAccessory, NoteType } from '@shared/types'
import { toast } from 'sonner'

export function NotesTab(): React.ReactElement {
    const [clients, setClients] = useState<Client[]>([])
    const [collaborators, setCollaborators] = useState<Collaborator[]>([])
    const [settings, setSettings] = useState<Settings | null>(null)
    const [loading, setLoading] = useState(false)

    // Form state
    const [noteType, setNoteType] = useState<NoteType>('vestido')
    const [selectedClientId, setSelectedClientId] = useState<number | null>(null)
    const [clientSearch, setClientSearch] = useState('')
    const [items, setItems] = useState<NoteItem[]>([
        { description: '', quantity: 1, unitPrice: 0, subtotal: 0 }
    ])
    const [accessories, setAccessories] = useState<NoteAccessory[]>([])
    const [selectedPayments, setSelectedPayments] = useState<string[]>([])
    const [generateContract, setGenerateContract] = useState(true)
    const [showClientDropdown, setShowClientDropdown] = useState(false)
    const [dateFrom, setDateFrom] = useState('')
    const [dateTo, setDateTo] = useState('')
    const [dateEvent, setDateEvent] = useState('')
    const [dateProva, setDateProva] = useState('')
    const [selectedCollaboratorId, setSelectedCollaboratorId] = useState<string>('empresa')

    useEffect(() => {
        loadData()
    }, [])

    const loadData = async () => {
        try {
            const [clientsData, settingsData, collaboratorsData] = await Promise.all([
                window.api.clientsList(),
                window.api.settingsGet(),
                window.api.collaboratorsList()
            ])
            setClients(clientsData)
            setSettings(settingsData)
            setCollaborators(collaboratorsData)
        } catch (err: any) {
            toast.error(err.message || 'Erro ao carregar dados')
        }
    }

    // Update accessories when type changes
    useEffect(() => {
        if (!settings) return
        const accList =
            noteType === 'vestido' ? settings.accessoriesVestido : settings.accessoriesTerno
        setAccessories(accList.map((name) => ({ name, checked: false, price: 0 })))
    }, [noteType, settings])

    const filteredClients = useMemo(() => {
        if (!clientSearch.trim()) return clients
        const term = clientSearch.toLowerCase()
        return clients.filter(
            (c) =>
                c.name.toLowerCase().includes(term) ||
                c.cpf.includes(term) ||
                c.phone.includes(term)
        )
    }, [clients, clientSearch])

    const selectedClient = useMemo(
        () => clients.find((c) => c.id === selectedClientId) || null,
        [clients, selectedClientId]
    )

    // Item handlers
    const addItem = () => {
        setItems([...items, { description: '', quantity: 1, unitPrice: 0, subtotal: 0 }])
    }

    const removeItem = (index: number) => {
        if (items.length <= 1) return
        setItems(items.filter((_, i) => i !== index))
    }

    const updateItem = (index: number, field: keyof NoteItem, value: string | number) => {
        setItems((prev) =>
            prev.map((item, i) => {
                if (i !== index) return item
                const updated = { ...item, [field]: value }
                if (field === 'quantity' || field === 'unitPrice') {
                    updated.subtotal = updated.quantity * updated.unitPrice
                }
                return updated
            })
        )
    }

    // Accessory handlers
    const toggleAccessory = (index: number) => {
        setAccessories((prev) =>
            prev.map((acc, i) => (i === index ? { ...acc, checked: !acc.checked } : acc))
        )
    }

    const updateAccessoryPrice = (index: number, price: number) => {
        setAccessories((prev) => prev.map((acc, i) => (i === index ? { ...acc, price } : acc)))
    }

    // Payment handler
    const togglePayment = (method: string) => {
        setSelectedPayments((prev) =>
            prev.includes(method) ? prev.filter((m) => m !== method) : [...prev, method]
        )
    }

    // Totals
    const totalItems = useMemo(() => items.reduce((sum, item) => sum + item.subtotal, 0), [items])
    const totalAccessories = useMemo(
        () => accessories.filter((a) => a.checked).reduce((sum, a) => sum + a.price, 0),
        [accessories]
    )
    const totalGeneral = totalItems + totalAccessories

    const formatCurrency = (v: number) =>
        v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

    // Submit
    const handleSubmit = async () => {
        if (!selectedClientId) {
            toast.warning('Selecione um cliente')
            return
        }
        if (items.some((i) => !i.description.trim())) {
            toast.warning('Preencha a descrição de todos os itens')
            return
        }
        if (selectedPayments.length === 0) {
            toast.warning('Selecione pelo menos uma forma de pagamento')
            return
        }

        setLoading(true)
        try {
            const collaboratorId = selectedCollaboratorId !== 'empresa' ? parseInt(selectedCollaboratorId) : undefined
            const note = await window.api.notesCreate({
                type: noteType,
                clientId: selectedClientId,
                collaboratorId,
                items,
                accessories,
                paymentMethods: selectedPayments,
                totalItems,
                totalAccessories,
                totalGeneral,
                generateContract,
                dateFrom: dateFrom || undefined,
                dateTo: dateTo || undefined,
                dateEvent: dateEvent || undefined,
                dateProva: dateProva || undefined
            })

            toast.success(`Nota #${note.noteNumber}/${note.year} criada com sucesso!`)

            // Open PDFs
            if (note.pdfPath) {
                try { await window.api.pdfOpen(note.pdfPath) } catch { /* ignore */ }
            }
            if (note.contractPdfPath) {
                await new Promise((r) => setTimeout(r, 800))
                try { await window.api.pdfOpen(note.contractPdfPath) } catch { /* ignore */ }
            }

            // Reset form
            setSelectedClientId(null)
            setClientSearch('')
            setSelectedCollaboratorId('empresa')
            setItems([{ description: '', quantity: 1, unitPrice: 0, subtotal: 0 }])
            setSelectedPayments([])
            setDateFrom('')
            setDateTo('')
            setDateEvent('')
            setDateProva('')
            if (settings) {
                const accList =
                    noteType === 'vestido' ? settings.accessoriesVestido : settings.accessoriesTerno
                setAccessories(accList.map((name) => ({ name, checked: false, price: 0 })))
            }
        } catch (err: any) {
            toast.error(err.message || 'Erro ao criar nota')
        }
        setLoading(false)
    }

    return (
        <div className="space-y-3 px-2 py-2 pb-6 w-full">
            <div>
                <h2 className="text-2xl font-bold">Criar Nota</h2>
                <p className="text-muted-foreground">Preencha os dados para gerar a nota/contrato</p>
            </div>

            {/* Tipo, Cliente e Responsável */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <Card>
                    <CardHeader className="pb-3">
                        <CardTitle className="text-base">Tipo de Serviço</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <Select value={noteType} onValueChange={(v) => setNoteType(v as NoteType)}>
                            <SelectTrigger>
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="vestido">👗 Vestido</SelectItem>
                                <SelectItem value="terno">🤵 Terno</SelectItem>
                            </SelectContent>
                        </Select>
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader className="pb-3">
                        <CardTitle className="text-base">Cliente</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <div className="relative">
                            <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                            <Input
                                placeholder="Buscar cliente..."
                                value={selectedClient ? selectedClient.name : clientSearch}
                                onChange={(e) => {
                                    setClientSearch(e.target.value)
                                    setSelectedClientId(null)
                                    setShowClientDropdown(true)
                                }}
                                onFocus={() => setShowClientDropdown(true)}
                                className="pl-10"
                            />
                            {showClientDropdown && !selectedClientId && (
                                <div className="absolute z-50 top-full left-0 right-0 mt-1 bg-popover border rounded-md shadow-md max-h-48 overflow-auto">
                                    {filteredClients.length === 0 ? (
                                        <div className="p-3 text-sm text-muted-foreground text-center">
                                            Nenhum cliente encontrado
                                        </div>
                                    ) : (
                                        filteredClients.map((c) => (
                                            <button
                                                key={c.id}
                                                className="w-full text-left px-3 py-2 hover:bg-accent text-sm transition-colors"
                                                onClick={() => {
                                                    setSelectedClientId(c.id)
                                                    setClientSearch(c.name)
                                                    setShowClientDropdown(false)
                                                }}
                                            >
                                                <span className="font-medium">{c.name}</span>
                                                <span className="text-muted-foreground ml-2">
                                                    {c.cpf.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4')}
                                                </span>
                                            </button>
                                        ))
                                    )}
                                </div>
                            )}
                        </div>
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader className="pb-3">
                        <CardTitle className="text-base">Responsável pelo Aluguel</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <Select value={selectedCollaboratorId} onValueChange={setSelectedCollaboratorId}>
                            <SelectTrigger>
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="empresa">Empresa</SelectItem>
                                {collaborators.map((collab) => (
                                    <SelectItem key={collab.id} value={String(collab.id)}>
                                        {collab.name}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </CardContent>
                </Card>
            </div>

            {/* Itens */}
            <Card>
                <CardHeader className="pb-3">
                    <div className="flex items-center justify-between">
                        <CardTitle className="text-base">Itens</CardTitle>
                        <Button variant="outline" size="sm" onClick={addItem} className="gap-1">
                            <Plus className="h-4 w-4" />
                            Adicionar Item
                        </Button>
                    </div>
                </CardHeader>
                <CardContent>
                    <div className="space-y-3">
                        {/* Header (Hidden on Mobile) */}
                        <div className="hidden md:grid grid-cols-12 gap-2 text-sm font-medium text-muted-foreground px-1">
                            <div className="col-span-5">Descrição</div>
                            <div className="col-span-2">Quantidade</div>
                            <div className="col-span-2">Vlr. Unitário</div>
                            <div className="col-span-2">Subtotal</div>
                            <div className="col-span-1"></div>
                        </div>

                        {items.map((item, index) => (
                            <div key={index} className="grid grid-cols-1 md:grid-cols-12 gap-2 items-center p-2 rounded-lg border md:border-0 bg-muted/20 md:bg-transparent">
                                <div className="col-span-1 md:col-span-5">
                                    <Label className="md:hidden text-xs text-muted-foreground">Descrição</Label>
                                    <Input
                                        value={item.description}
                                        onChange={(e) => updateItem(index, 'description', e.target.value)}
                                        placeholder="Descrição do item"
                                    />
                                </div>
                                <div className="grid grid-cols-2 gap-2 md:contents">
                                    <div className="col-span-1 md:col-span-2">
                                        <Label className="md:hidden text-xs text-muted-foreground">Qtd</Label>
                                        <Input
                                            type="number"
                                            value={item.quantity}
                                            onChange={(e) => updateItem(index, 'quantity', parseInt(e.target.value) || 1)}
                                            min={1}
                                        />
                                    </div>
                                    <div className="col-span-1 md:col-span-2">
                                        <Label className="md:hidden text-xs text-muted-foreground">Unitário</Label>
                                        <Input
                                            type="number"
                                            value={item.unitPrice}
                                            onChange={(e) => updateItem(index, 'unitPrice', parseFloat(e.target.value) || 0)}
                                            min={0}
                                            step="0.01"
                                        />
                                    </div>
                                </div>
                                <div className="flex items-center justify-between md:contents">
                                    <div className="col-span-2 text-sm font-medium px-3 py-2 bg-muted rounded w-full md:w-auto text-center md:text-left">
                                        <span className="md:hidden mr-2 text-muted-foreground font-normal">Subtotal:</span>
                                        {formatCurrency(item.subtotal)}
                                    </div>
                                    <div className="col-span-1 flex justify-end">
                                        <Button
                                            variant="ghost"
                                            size="icon"
                                            onClick={() => removeItem(index)}
                                            disabled={items.length <= 1}
                                            className="text-destructive hover:text-destructive"
                                        >
                                            <Trash2 className="h-4 w-4" />
                                        </Button>
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                </CardContent>
            </Card>

            {/* Acessórios */}
            <Card>
                <CardHeader className="pb-3">
                    <CardTitle className="text-base">
                        Acessórios ({noteType === 'vestido' ? 'Vestido' : 'Terno'})
                    </CardTitle>
                </CardHeader>
                <CardContent>
                    {accessories.length === 0 ? (
                        <p className="text-sm text-muted-foreground">
                            Configure os acessórios na aba Configurações
                        </p>
                    ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                            {accessories.map((acc, index) => (
                                <div
                                    key={index}
                                    className="flex items-center gap-3 p-3 rounded-lg border bg-card hover:bg-accent/30 transition-colors"
                                >
                                    <Checkbox
                                        checked={acc.checked}
                                        onCheckedChange={() => toggleAccessory(index)}
                                    />
                                    <Label className="flex-1 cursor-pointer" onClick={() => toggleAccessory(index)}>
                                        {acc.name}
                                    </Label>
                                    {acc.checked && (
                                        <Input
                                            type="number"
                                            value={acc.price}
                                            onChange={(e) => updateAccessoryPrice(index, parseFloat(e.target.value) || 0)}
                                            className="w-24 h-8 text-sm"
                                            placeholder="R$"
                                            min={0}
                                            step="0.01"
                                        />
                                    )}
                                </div>
                            ))}
                        </div>
                    )}
                </CardContent>
            </Card>

            {/* Datas */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base">Datas</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  <div className="space-y-1">
                    <Label className="text-xs text-muted-foreground">Data evento</Label>
                    <Input
                      type="date"
                      value={dateEvent}
                      onChange={(e) => setDateEvent(e.target.value)}
                      className="h-9 text-sm"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs text-muted-foreground">Data prova</Label>
                    <Input
                      type="date"
                      value={dateProva}
                      onChange={(e) => setDateProva(e.target.value)}
                      className="h-9 text-sm"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs text-muted-foreground">Data retirada</Label>
                    <Input
                      type="date"
                      value={dateFrom}
                      onChange={(e) => setDateFrom(e.target.value)}
                      className="h-9 text-sm"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs text-muted-foreground">Data devolução</Label>
                    <Input
                      type="date"
                      value={dateTo}
                      onChange={(e) => setDateTo(e.target.value)}
                      className="h-9 text-sm"
                    />
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Forma de Pagamento */}
            <Card>
                <CardHeader className="pb-3">
                    <CardTitle className="text-base">Forma de Pagamento</CardTitle>
                </CardHeader>
                <CardContent>
                    {settings?.paymentMethodOptions.length === 0 ? (
                        <p className="text-sm text-muted-foreground">
                            Configure as formas de pagamento na aba Configurações
                        </p>
                    ) : (
                        <div className="flex flex-wrap gap-3">
                            {settings?.paymentMethodOptions.map((method) => (
                                <div
                                    key={method}
                                    className="flex items-center gap-2 p-3 rounded-lg border bg-card hover:bg-accent/30 transition-colors cursor-pointer"
                                    onClick={() => togglePayment(method)}
                                >
                                    <Checkbox checked={selectedPayments.includes(method)} />
                                    <Label className="cursor-pointer">{method}</Label>
                                </div>
                            ))}
                        </div>
                    )}
                </CardContent>
            </Card>

            {/* Totais e Ações */}
            <Card className="border-primary/20">
                <CardContent className="pt-6 p ">
                    <div className="flex flex-col md:flex-row items-end justify-between gap-6 ">
                        <div className="space-y-4  w-full md:w-auto">
                            <div className="flex items-center gap-3">
                                <Checkbox
                                    checked={generateContract}
                                    onCheckedChange={(v) => setGenerateContract(!!v)}
                                />
                                <Label className="cursor-pointer" onClick={() => setGenerateContract(!generateContract)}>
                                    Gerar contrato junto da nota
                                </Label>
                            </div>

                        </div>

                        <div className="text-right space-y-1 w-full md:w-auto">
                            <div className="text-sm text-muted-foreground flex justify-between md:justify-end gap-4">
                                <span>Itens:</span>
                                <span className="font-medium text-foreground">{formatCurrency(totalItems)}</span>
                            </div>
                            <div className="text-sm text-muted-foreground flex justify-between md:justify-end gap-4">
                                <span>Acessórios:</span>
                                <span className="font-medium text-foreground">{formatCurrency(totalAccessories)}</span>
                            </div>
                            <Separator className="my-2" />
                            <div className="text-xl font-bold flex justify-between md:justify-end gap-4">
                                <span>Total:</span>
                                <span>{formatCurrency(totalGeneral)}</span>
                            </div>
                        </div>
                    </div>

                    <div className="flex justify-end mt-6">
                        <Button size="lg" onClick={handleSubmit} disabled={loading} className="w-full md:w-auto gap-2">
                            <FileText className="h-5 w-5" />
                            {loading ? 'Gerando...' : 'Gerar Nota / Contrato'}
                        </Button>
                    </div>
                </CardContent>
            </Card>
        </div>
    )
}
