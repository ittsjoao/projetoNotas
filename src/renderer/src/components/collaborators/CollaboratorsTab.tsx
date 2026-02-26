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
import { Plus, Trash2, UserCog, Loader2 } from 'lucide-react'
import { ConfirmDialog } from '@renderer/components/ui/confirm-dialog'
import type { Collaborator, CollaboratorInput } from '@shared/types'
import { toast } from 'sonner'

export function CollaboratorsTab(): React.ReactElement {
    const [collaborators, setCollaborators] = useState<Collaborator[]>([])
    const [dialogOpen, setDialogOpen] = useState(false)
    const [loading, setLoading] = useState(false)
    const [deletingId, setDeletingId] = useState<number | null>(null)
    const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null)

    const [form, setForm] = useState<CollaboratorInput>({
        name: '',
        age: 0,
        cpf: null
    })

    const loadCollaborators = useCallback(async () => {
        try {
            const data = await window.api.collaboratorsList()
            setCollaborators(data)
        } catch (err: any) {
            toast.error(err.message || 'Erro ao carregar colaboradores')
        }
    }, [])

    useEffect(() => {
        loadCollaborators()
    }, [loadCollaborators])

    const resetForm = () => {
        setForm({ name: '', age: 0, cpf: null })
    }

    const openNewDialog = () => {
        resetForm()
        setDialogOpen(true)
    }

    const handleSave = async () => {
        setLoading(true)
        try {
            await window.api.collaboratorsCreate(form)
            toast.success('Colaborador cadastrado com sucesso!')
            setDialogOpen(false)
            resetForm()
            await loadCollaborators()
        } catch (err: any) {
            toast.error(err.message || 'Erro ao salvar colaborador')
        }
        setLoading(false)
    }

    const handleDelete = async () => {
        if (!confirmDeleteId) return
        setDeletingId(confirmDeleteId)
        try {
            await window.api.collaboratorsDelete(confirmDeleteId)
            toast.success('Colaborador excluído')
            setConfirmDeleteId(null)
            await loadCollaborators()
        } catch (err: any) {
            toast.error(err.message || 'Erro ao excluir')
        } finally {
            setDeletingId(null)
        }
    }

    const formatCpf = (value: string) => {
        if (!value) return ''
        const digits = value.replace(/\D/g, '').slice(0, 11)
        return digits
            .replace(/(\d{3})(\d)/, '$1.$2')
            .replace(/(\d{3})(\d)/, '$1.$2')
            .replace(/(\d{3})(\d{1,2})$/, '$1-$2')
    }

    return (
        <div className="space-y-4">
            <div className="flex items-center justify-between">
                <div>
                    <h2 className="text-2xl font-bold">Colaboradores</h2>
                    <p className="text-muted-foreground">Gerencie o cadastro de colaboradores</p>
                </div>
                <Button onClick={openNewDialog} className="gap-2">
                    <Plus className="h-4 w-4" />
                    Novo Colaborador
                </Button>
            </div>

            <div className="grid gap-3">
                {collaborators.length === 0 ? (
                    <Card>
                        <CardContent className="flex flex-col items-center justify-center py-12 text-muted-foreground">
                            <UserCog className="h-12 w-12 mb-4 opacity-50" />
                            <p>Nenhum colaborador cadastrado</p>
                            <Button variant="link" onClick={openNewDialog}>
                                Cadastrar primeiro colaborador
                            </Button>
                        </CardContent>
                    </Card>
                ) : (
                    collaborators.map((collab) => (
                        <Card key={collab.id} className="hover:bg-accent/50 transition-colors">
                            <CardContent className="flex items-center justify-between p-4">
                                <div className="flex-1 min-w-0">
                                    <h3 className="font-semibold truncate">{collab.name}</h3>
                                    <div className="flex gap-4 mt-1 text-sm text-muted-foreground">
                                        <span>{collab.age} anos</span>
                                        {collab.cpf && (
                                            <span className="text-xs bg-muted px-2 py-0.5 rounded">
                                                {formatCpf(collab.cpf)}
                                            </span>
                                        )}
                                    </div>
                                </div>
                                <div className="flex gap-2 ml-4">
                                    <Button
                                        variant="ghost"
                                        size="icon"
                                        onClick={() => setConfirmDeleteId(collab.id)}
                                        disabled={deletingId === collab.id}
                                        className="text-destructive hover:text-destructive"
                                    >
                                        {deletingId === collab.id ? (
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

            <ConfirmDialog
                open={confirmDeleteId !== null}
                onOpenChange={(open) => { if (!open) setConfirmDeleteId(null) }}
                title="Excluir Colaborador"
                description="Deseja realmente excluir este colaborador?"
                confirmLabel="Excluir"
                onConfirm={handleDelete}
                loading={deletingId !== null}
            />

            <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
                <DialogContent className="max-w-md">
                    <DialogHeader>
                        <DialogTitle>Novo Colaborador</DialogTitle>
                        <DialogDescription>
                            Preencha os dados para cadastrar um novo colaborador
                        </DialogDescription>
                    </DialogHeader>

                    <div className="grid gap-4 py-4">
                        <div className="space-y-2">
                            <Label htmlFor="collab-name">Nome Completo *</Label>
                            <Input
                                id="collab-name"
                                value={form.name}
                                onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))}
                                placeholder="Nome do colaborador"
                            />
                        </div>
                        <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-2">
                                <Label htmlFor="collab-age">Idade *</Label>
                                <Input
                                    id="collab-age"
                                    type="number"
                                    value={form.age || ''}
                                    onChange={(e) => setForm((prev) => ({ ...prev, age: parseInt(e.target.value) || 0 }))}
                                    placeholder="Idade"
                                    min={1}
                                />
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="collab-cpf">CPF (opcional)</Label>
                                <Input
                                    id="collab-cpf"
                                    value={formatCpf(form.cpf || '')}
                                    onChange={(e) => setForm((prev) => ({ ...prev, cpf: e.target.value.replace(/\D/g, '').slice(0, 11) || null }))}
                                    placeholder="000.000.000-00"
                                    maxLength={14}
                                />
                            </div>
                        </div>
                    </div>

                    <DialogFooter>
                        <Button variant="outline" onClick={() => setDialogOpen(false)}>
                            Cancelar
                        </Button>
                        <Button onClick={handleSave} disabled={loading}>
                            {loading ? 'Salvando...' : 'Cadastrar'}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    )
}
