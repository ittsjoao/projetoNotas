import React, { useState, useEffect, useCallback } from 'react'
import { Button } from '@renderer/components/ui/button'
import { Input } from '@renderer/components/ui/input'
import { Label } from '@renderer/components/ui/label'
import { Card, CardContent } from '@renderer/components/ui/card'
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogFooter,
    DialogDescription
} from '@renderer/components/ui/dialog'
import { Separator } from '@renderer/components/ui/separator'
import { Search, Plus, Pencil, Trash2, UserPlus, Users, MapPin, Loader2 } from 'lucide-react'
import { ConfirmDialog } from '@renderer/components/ui/confirm-dialog'
import type { Client, ClientInput } from '@shared/types'
import { toast } from 'sonner'

export function ClientsTab(): React.ReactElement {
    const [clients, setClients] = useState<Client[]>([])
    const [search, setSearch] = useState('')
    const [dialogOpen, setDialogOpen] = useState(false)
    const [editingClient, setEditingClient] = useState<Client | null>(null)
    const [loading, setLoading] = useState(false)
    const [fetchingCep, setFetchingCep] = useState(false)
    const [deletingClient, setDeletingClient] = useState<number | null>(null)
    const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null)

    const [form, setForm] = useState<ClientInput>({
        name: '',
        cpf: '',
        phone: '',
        email: null,
        street: '',
        number: '',
        complement: null,
        neighborhood: '',
        city: '',
        state: '',
        zip: ''
    })

    const loadClients = useCallback(async () => {
        try {
            const data = await window.api.clientsList(search)
            setClients(data)
        } catch (err: any) {
            toast.error(err.message || 'Erro ao carregar clientes')
        }
    }, [search])

    useEffect(() => {
        loadClients()
    }, [loadClients])

    const resetForm = () => {
        setForm({
            name: '',
            cpf: '',
            phone: '',
            email: null,
            street: '',
            number: '',
            complement: null,
            neighborhood: '',
            city: '',
            state: '',
            zip: ''
        })
        setEditingClient(null)
    }

    const openNewDialog = () => {
        resetForm()
        setDialogOpen(true)
    }

    const openEditDialog = (client: Client) => {
        setEditingClient(client)
        setForm({
            name: client.name,
            cpf: client.cpf,
            phone: client.phone,
            email: client.email,
            street: client.street,
            number: client.number,
            complement: client.complement,
            neighborhood: client.neighborhood,
            city: client.city,
            state: client.state,
            zip: client.zip
        })
        setDialogOpen(true)
    }

    const handleSave = async () => {
        setLoading(true)
        try {
            if (editingClient) {
                await window.api.clientsUpdate(editingClient.id, form)
                toast.success('Cliente atualizado com sucesso!')
            } else {
                await window.api.clientsCreate(form)
                toast.success('Cliente cadastrado com sucesso!')
            }
            setDialogOpen(false)
            resetForm()
            await loadClients()
        } catch (err: any) {
            toast.error(err.message || 'Erro ao salvar cliente')
        }
        setLoading(false)
    }

    const handleDelete = async () => {
        if (!confirmDeleteId) return

        setDeletingClient(confirmDeleteId)

        try {
            await window.api.clientsDelete(confirmDeleteId)
            toast.success('Cliente excluído')
            setConfirmDeleteId(null)
            await loadClients()
        } catch (err: any) {
            toast.error(err.message || 'Erro ao excluir')
        } finally {
            setDeletingClient(null)
        }
    }

    const updateField = (field: keyof ClientInput, value: string) => {
        setForm((prev) => ({ ...prev, [field]: value }))
    }

    const fetchCep = async () => {
        const cleanCep = form.zip.replace(/\D/g, '')
        if (cleanCep.length !== 8) {
            toast.warning('CEP deve ter 8 dígitos')
            return
        }
        setFetchingCep(true)
        try {
            const data = await window.api.viaCepFetch(cleanCep)
            setForm((prev) => ({
                ...prev,
                street: data.logradouro || prev.street,
                neighborhood: data.bairro || prev.neighborhood,
                city: data.localidade || prev.city,
                state: data.uf || prev.state,
                complement: data.complemento || prev.complement
            }))
            toast.success('Endereço preenchido pelo CEP!')
        } catch (err: any) {
            toast.error(err.message || 'CEP não encontrado')
        }
        setFetchingCep(false)
    }

    const formatCpf = (value: string) => {
        if (!value) return ''
        const digits = value.replace(/\D/g, '').slice(0, 11)
        return digits
            .replace(/(\d{3})(\d)/, '$1.$2')
            .replace(/(\d{3})(\d)/, '$1.$2')
            .replace(/(\d{3})(\d{1,2})$/, '$1-$2')
    }

    const formatPhone = (value: string) => {
        if (!value) return ''
        const digits = value.replace(/\D/g, '').slice(0, 11)
        if (digits.length <= 10) {
            return digits
                .replace(/(\d{2})(\d)/, '($1) $2')
                .replace(/(\d{4})(\d)/, '$1-$2')
        }
        return digits
            .replace(/(\d{2})(\d)/, '($1) $2')
            .replace(/(\d{5})(\d)/, '$1-$2')
    }

    const formatCep = (value: string) => {
        if (!value) return ''
        const digits = value.replace(/\D/g, '').slice(0, 8)
        return digits.replace(/(\d{5})(\d)/, '$1-$2')
    }

    return (
        <div className="space-y-4">
            <div className="flex items-center justify-between">
                <div>
                    <h2 className="text-2xl font-bold">Clientes</h2>
                    <p className="text-muted-foreground">Gerencie o cadastro de clientes</p>
                </div>
                <Button onClick={openNewDialog} className="gap-2">
                    <UserPlus className="h-4 w-4" />
                    Novo Cliente
                </Button>
            </div>

            <div className="relative">
                <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                <Input
                    placeholder="Buscar por nome, CPF ou telefone..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="pl-10"
                />
            </div>

            <div className="grid gap-3">
                {clients.length === 0 ? (
                    <Card>
                        <CardContent className="flex flex-col items-center justify-center py-12 text-muted-foreground">
                            <Users className="h-12 w-12 mb-4 opacity-50" />
                            <p>Nenhum cliente encontrado</p>
                            <Button variant="link" onClick={openNewDialog}>
                                Cadastrar primeiro cliente
                            </Button>
                        </CardContent>
                    </Card>
                ) : (
                    clients.map((client) => (
                        <Card key={client.id} className="hover:bg-accent/50 transition-colors">
                            <CardContent className="flex items-center justify-between p-4">
                                <div className="flex-1 min-w-0">
                                    <div className="flex items-center gap-3">
                                        <h3 className="font-semibold truncate">{client.name}</h3>
                                        <span className="text-xs text-muted-foreground bg-muted px-2 py-0.5 rounded">
                                            {formatCpf(client.cpf)}
                                        </span>
                                    </div>
                                    <div className="flex gap-4 mt-1 text-sm text-muted-foreground">
                                        <span>{formatPhone(client.phone)}</span>
                                        {client.email && <span>{client.email}</span>}
                                        <span>{client.city}/{client.state}</span>
                                    </div>
                                </div>
                                <div className="flex gap-2 ml-4">
                                    <Button variant="ghost" size="icon" onClick={() => openEditDialog(client)}>
                                        <Pencil className="h-4 w-4" />
                                    </Button>
                                    <Button
                                        variant="ghost"
                                        size="icon"
                                        onClick={() => setConfirmDeleteId(client.id)}
                                        disabled={deletingClient === client.id}
                                        className="text-destructive hover:text-destructive"
                                    >
                                        {deletingClient === client.id ? (
                                            <Loader2 className="h-4 w-4 animate-spin" />
                                        ) : (
                                            <Trash2 className="h-4 w-4" />
                                        )}
                                    </Button>
                                </div>
                            </CardContent>
                        </Card>
                    ))
                )}
            </div>

            {/* Dialog de confirmação de exclusão */}
            <ConfirmDialog
                open={confirmDeleteId !== null}
                onOpenChange={(open) => { if (!open) setConfirmDeleteId(null) }}
                title="Excluir Cliente"
                description="Deseja realmente excluir este cliente?"
                confirmLabel="Excluir"
                onConfirm={handleDelete}
                loading={deletingClient !== null}
            />

            {/* Dialog de criação/edição */}
            <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
                <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
                    <DialogHeader>
                        <DialogTitle>{editingClient ? 'Editar Cliente' : 'Novo Cliente'}</DialogTitle>
                        <DialogDescription>
                            {editingClient
                                ? 'Altere os dados do cliente'
                                : 'Preencha os dados para cadastrar um novo cliente'}
                        </DialogDescription>
                    </DialogHeader>

                    <div className="grid gap-4 py-4">
                        {/* Nome e CPF */}
                        <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-2">
                                <Label htmlFor="name">Nome Completo *</Label>
                                <Input
                                    id="name"
                                    value={form.name}
                                    onChange={(e) => updateField('name', e.target.value)}
                                    placeholder="Nome do cliente"
                                />
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="cpf">CPF *</Label>
                                <Input
                                    id="cpf"
                                    value={formatCpf(form.cpf)}
                                    onChange={(e) => updateField('cpf', e.target.value.replace(/\D/g, '').slice(0, 11))}
                                    placeholder="000.000.000-00"
                                    maxLength={14}
                                />
                            </div>
                        </div>

                        {/* Telefone e Email */}
                        <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-2">
                                <Label htmlFor="phone">Telefone *</Label>
                                <Input
                                    id="phone"
                                    value={formatPhone(form.phone)}
                                    onChange={(e) => updateField('phone', e.target.value.replace(/\D/g, '').slice(0, 11))}
                                    placeholder="(00) 00000-0000"
                                    maxLength={15}
                                />
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="email">Email</Label>
                                <Input
                                    id="email"
                                    type="email"
                                    value={form.email || ''}
                                    onChange={(e) => updateField('email', e.target.value)}
                                    placeholder="email@exemplo.com"
                                />
                            </div>
                        </div>

                        <Separator />

                        {/* CEP com busca automática */}
                        <div className="grid grid-cols-3 gap-4">
                            <div className="space-y-2">
                                <Label htmlFor="zip">CEP *</Label>
                                <div className="flex gap-2">
                                    <Input
                                        id="zip"
                                        value={formatCep(form.zip)}
                                        onChange={(e) => updateField('zip', e.target.value.replace(/\D/g, '').slice(0, 8))}
                                        placeholder="00000-000"
                                        maxLength={9}
                                        onBlur={() => {
                                            const clean = form.zip.replace(/\D/g, '')
                                            if (clean.length === 8) fetchCep()
                                        }}
                                    />
                                    <Button
                                        type="button"
                                        variant="outline"
                                        size="icon"
                                        onClick={fetchCep}
                                        disabled={fetchingCep}
                                        title="Buscar endereço pelo CEP"
                                    >
                                        {fetchingCep ? (
                                            <Loader2 className="h-4 w-4 animate-spin" />
                                        ) : (
                                            <MapPin className="h-4 w-4" />
                                        )}
                                    </Button>
                                </div>
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="state">UF *</Label>
                                <Input
                                    id="state"
                                    value={form.state}
                                    onChange={(e) => updateField('state', e.target.value.toUpperCase().slice(0, 2))}
                                    maxLength={2}
                                    placeholder="SP"
                                />
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="city">Cidade *</Label>
                                <Input
                                    id="city"
                                    value={form.city}
                                    onChange={(e) => updateField('city', e.target.value)}
                                />
                            </div>
                        </div>

                        {/* Endereço */}
                        <div className="grid grid-cols-3 gap-4">
                            <div className="col-span-2 space-y-2">
                                <Label htmlFor="street">Rua *</Label>
                                <Input
                                    id="street"
                                    value={form.street}
                                    onChange={(e) => updateField('street', e.target.value)}
                                />
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="number">Número *</Label>
                                <Input
                                    id="number"
                                    value={form.number}
                                    onChange={(e) => updateField('number', e.target.value)}
                                />
                            </div>
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-2">
                                <Label htmlFor="complement">Complemento</Label>
                                <Input
                                    id="complement"
                                    value={form.complement || ''}
                                    onChange={(e) => updateField('complement', e.target.value)}
                                />
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="neighborhood">Bairro *</Label>
                                <Input
                                    id="neighborhood"
                                    value={form.neighborhood}
                                    onChange={(e) => updateField('neighborhood', e.target.value)}
                                />
                            </div>
                        </div>
                    </div>

                    <DialogFooter>
                        <Button variant="outline" onClick={() => setDialogOpen(false)}>
                            Cancelar
                        </Button>
                        <Button onClick={handleSave} disabled={loading}>
                            {loading ? 'Salvando...' : editingClient ? 'Salvar' : 'Cadastrar'}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    )
}
