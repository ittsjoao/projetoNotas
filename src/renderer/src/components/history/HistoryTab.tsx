import React, { useState, useEffect, useCallback } from 'react'
import { Button } from '@renderer/components/ui/button'
import { Input } from '@renderer/components/ui/input'
import { Card, CardContent } from '@renderer/components/ui/card'
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue
} from '@renderer/components/ui/select'
import { Eye, Printer, Trash2, FileDown, Search, Calendar, FileText, Loader2, X } from 'lucide-react'
import { ConfirmDialog } from '@renderer/components/ui/confirm-dialog'
import type { Note, NoteFilters, NoteType, Collaborator } from '@shared/types'
import { toast } from 'sonner'

export function HistoryTab(): React.ReactElement {
    const [notes, setNotes] = useState<Note[]>([])
    const [total, setTotal] = useState(0)
    const [page, setPage] = useState(1)
    const [loading, setLoading] = useState(false)
    const [deletingNote, setDeletingNote] = useState<number | null>(null)
    const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null)
    const pageSize = 20

    // Filters
    const [search, setSearch] = useState('')
    const [typeFilter, setTypeFilter] = useState<string>('all')
    const [collaboratorFilter, setCollaboratorFilter] = useState<string>('all')
    const [collaborators, setCollaborators] = useState<Collaborator[]>([])
    const [dateFrom, setDateFrom] = useState('')
    const [dateTo, setDateTo] = useState('')

    const loadCollaborators = useCallback(async () => {
        try {
            const data = await window.api.collaboratorsList()
            setCollaborators(data)
        } catch { /* ignore */ }
    }, [])

    const loadNotes = useCallback(async () => {
        setLoading(true)
        try {
            const filters: NoteFilters = {
                page,
                limit: pageSize
            }
            if (search.trim()) filters.search = search.trim()
            if (typeFilter !== 'all') filters.type = typeFilter as NoteType
            if (collaboratorFilter !== 'all') filters.collaboratorId = parseInt(collaboratorFilter)
            if (dateFrom) filters.dateFrom = dateFrom
            if (dateTo) filters.dateTo = dateTo

            const data = await window.api.notesList(filters)
            setNotes(data.notes)
            setTotal(data.total)
        } catch (err: any) {
            toast.error(err.message || 'Erro ao carregar histórico')
        }
        setLoading(false)
    }, [search, typeFilter, collaboratorFilter, dateFrom, dateTo, page])

    // Reset page when filters change
    useEffect(() => {
        setPage(1)
    }, [search, typeFilter, collaboratorFilter, dateFrom, dateTo])

    useEffect(() => {
        loadCollaborators()
    }, [loadCollaborators])

    useEffect(() => {
        loadNotes()
    }, [loadNotes])

    const totalPages = Math.ceil(total / pageSize)

    const handleDelete = async () => {
        if (!confirmDeleteId) return

        setDeletingNote(confirmDeleteId)

        try {
            await window.api.notesDelete(confirmDeleteId)
            toast.success('Nota excluída do histórico')
            setConfirmDeleteId(null)
            await loadNotes()
        } catch (err: any) {
            toast.error(err.message || 'Erro ao excluir')
        } finally {
            setDeletingNote(null)
        }
    }

    const handleOpenPdf = async (path: string | null) => {
        if (!path) {
            toast.warning('PDF não encontrado')
            return
        }
        try {
            await window.api.pdfOpen(path)
        } catch (err: any) {
            toast.error(err.message || 'Erro ao abrir PDF')
        }
    }

    const handlePrint = async (path: string | null) => {
        if (!path) {
            toast.warning('PDF não encontrado')
            return
        }
        try {
            await window.api.pdfPrint(path)
        } catch (err: any) {
            toast.error(err.message || 'Erro ao imprimir PDF')
        }
    }

    const clearFilters = () => {
        setSearch('')
        setTypeFilter('all')
        setCollaboratorFilter('all')
        setDateFrom('')
        setDateTo('')
        setPage(1)
    }

    const formatDate = (dateStr: string) => {
        try {
            const date = new Date(dateStr)
            return date.toLocaleDateString('pt-BR', {
                day: '2-digit',
                month: '2-digit',
                year: 'numeric',
                hour: '2-digit',
                minute: '2-digit'
            })
        } catch {
            return dateStr
        }
    }

    const formatCurrency = (v: number) =>
        v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

    const hasFilters = search || typeFilter !== 'all' || collaboratorFilter !== 'all' || dateFrom || dateTo

    return (
        <div className="space-y-4">
            <div className="flex justify-between items-center">
                <div>
                    <h2 className="text-2xl font-bold">Histórico</h2>
                    <p className="text-muted-foreground">Notas emitidas e contratos</p>
                </div>
                <Button variant="outline" size="sm" onClick={loadNotes} disabled={loading} title="Recarregar">
                    {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Atualizar'}
                </Button>
            </div>

            {/* Filtros */}
            <Card>
                <CardContent className="pt-4">
                    <div className="flex flex-wrap gap-4 items-end">
                        <div className="flex-1 min-w-[200px]">
                            <div className="relative">
                                <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                                <Input
                                    placeholder="Buscar por cliente ou nº da nota..."
                                    value={search}
                                    onChange={(e) => setSearch(e.target.value)}
                                    className="pl-10"
                                />
                            </div>
                        </div>

                        <div className="w-36">
                            <Select value={typeFilter} onValueChange={setTypeFilter}>
                                <SelectTrigger>
                                    <SelectValue placeholder="Tipo" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="all">Todos</SelectItem>
                                    <SelectItem value="vestido">Vestido</SelectItem>
                                    <SelectItem value="terno">Terno</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>

                        <div className="w-44">
                            <Select value={collaboratorFilter} onValueChange={setCollaboratorFilter}>
                                <SelectTrigger>
                                    <SelectValue placeholder="Colaborador" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="all">Todos</SelectItem>
                                    {collaborators.map((collab) => (
                                        <SelectItem key={collab.id} value={String(collab.id)}>
                                            {collab.name}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>

                        <div className="flex items-center gap-2">
                            <Calendar className="h-4 w-4 text-muted-foreground" />
                            <Input
                                type="date"
                                value={dateFrom}
                                onChange={(e) => setDateFrom(e.target.value)}
                                className="w-36"
                                title="Data inicial"
                            />
                            <span className="text-muted-foreground text-sm">até</span>
                            <Input
                                type="date"
                                value={dateTo}
                                onChange={(e) => setDateTo(e.target.value)}
                                className="w-36"
                                title="Data final"
                            />
                        </div>

                        {hasFilters && (
                            <Button variant="ghost" size="icon" onClick={clearFilters} title="Limpar filtros">
                                <X className="h-4 w-4" />
                            </Button>
                        )}
                    </div>
                </CardContent>
            </Card>

            {/* Lista */}
            {loading && notes.length === 0 ? (
                <div className="flex justify-center py-12 text-muted-foreground">
                    <Loader2 className="h-8 w-8 animate-spin" />
                </div>
            ) : notes.length === 0 ? (
                <Card>
                    <CardContent className="flex flex-col items-center justify-center py-12 text-muted-foreground">
                        <FileText className="h-12 w-12 mb-4 opacity-50" />
                        <p>Nenhuma nota encontrada</p>
                        {hasFilters && (
                            <Button variant="link" onClick={clearFilters}>
                                Limpar filtros
                            </Button>
                        )}
                    </CardContent>
                </Card>
            ) : (
                <div className="space-y-4">
                    <div className="space-y-2">
                        {/* Header */}
                        <div className="grid grid-cols-12 gap-2 px-4 py-2 text-sm font-medium text-muted-foreground border-b mb-2">
                            <div className="col-span-1">Nº</div>
                            <div className="col-span-2">Data</div>
                            <div className="col-span-3">Cliente</div>
                            <div className="col-span-1">Tipo</div>
                            <div className="col-span-2 text-right">Total</div>
                            <div className="col-span-3 text-right">Ações</div>
                        </div>

                        {notes.map((note) => (
                            <Card key={note.id} className="hover:bg-accent/30 transition-colors">
                                <CardContent className="grid grid-cols-12 gap-2 items-center p-3">
                                    <div className="col-span-1">
                                        <span className="font-mono font-semibold text-sm">
                                            {note.noteNumber}/{note.year}
                                        </span>
                                    </div>
                                    <div className="col-span-2 text-sm text-muted-foreground">
                                        {formatDate(note.createdAt)}
                                    </div>
                                    <div className="col-span-3">
                                        <div className="font-medium truncate" title={note.clientName}>{note.clientName || '—'}</div>
                                        {note.clientCpf && (
                                            <div className="text-xs text-muted-foreground">
                                                {note.clientCpf.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4')}
                                            </div>
                                        )}
                                    </div>
                                    <div className="col-span-1">
                                        <span
                                            className={`text-xs px-2 py-0.5 rounded-full ${note.type === 'vestido'
                                                ? 'bg-pink-500/20 text-pink-700 dark:text-pink-300'
                                                : 'bg-blue-500/20 text-blue-700 dark:text-blue-300'
                                                }`}
                                        >
                                            {note.type === 'vestido' ? '👗 Vestido' : '🤵 Terno'}
                                        </span>
                                    </div>
                                    <div className="col-span-2 text-right font-semibold text-sm">
                                        {formatCurrency(note.totalGeneral)}
                                    </div>
                                    <div className="col-span-3 flex justify-end gap-1">
                                        <Button
                                            variant="ghost"
                                            size="icon"
                                            onClick={() => handleOpenPdf(note.pdfPath)}
                                            title="Visualizar Nota"
                                            className="h-8 w-8"
                                        >
                                            <Eye className="h-4 w-4" />
                                        </Button>
                                        <Button
                                            variant="ghost"
                                            size="icon"
                                            onClick={() => handlePrint(note.pdfPath)}
                                            title="Imprimir Nota"
                                            className="h-8 w-8"
                                        >
                                            <Printer className="h-4 w-4" />
                                        </Button>
                                        {note.contractPdfPath ? (
                                            <Button
                                                variant="ghost"
                                                size="icon"
                                                onClick={() => handleOpenPdf(note.contractPdfPath)}
                                                title="Ver Contrato"
                                                className="h-8 w-8 text-blue-600 dark:text-blue-400"
                                            >
                                                <FileDown className="h-4 w-4" />
                                            </Button>
                                        ) : (
                                            <div className="w-8" />
                                        )}
                                        <Button
                                            variant="ghost"
                                            size="icon"
                                            onClick={() => setConfirmDeleteId(note.id)}
                                            disabled={deletingNote === note.id}
                                            title="Excluir do Histórico"
                                            className="h-8 w-8 text-destructive hover:text-destructive"
                                        >
                                            {deletingNote === note.id ? (
                                                <Loader2 className="h-4 w-4 animate-spin" />
                                            ) : (
                                                <Trash2 className="h-4 w-4" />
                                            )}
                                        </Button>
                                    </div>
                                </CardContent>
                            </Card>
                        ))}
                    </div>

                    {/* Pagination Controls */}
                    {totalPages > 1 && (
                        <div className="flex items-center justify-between border-t pt-4">
                            <div className="text-sm text-muted-foreground">
                                Mostrando {notes.length} de {total} registros (Página {page} de {totalPages})
                            </div>
                            <div className="flex gap-2">
                                <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                                    disabled={page === 1 || loading}
                                >
                                    Anterior
                                </Button>
                                <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                                    disabled={page === totalPages || loading}
                                >
                                    Próxima
                                </Button>
                            </div>
                        </div>
                    )}
                </div>
            )}

            {/* Dialog de confirmação de exclusão */}
            <ConfirmDialog
                open={confirmDeleteId !== null}
                onOpenChange={(open) => { if (!open) setConfirmDeleteId(null) }}
                title="Excluir Nota"
                description="Deseja excluir esta nota do histórico? O arquivo PDF NÃO será apagado do disco."
                confirmLabel="Excluir"
                onConfirm={handleDelete}
                loading={deletingNote !== null}
            />
        </div>
    )
}
