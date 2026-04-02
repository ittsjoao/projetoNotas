import React, { useState, useEffect } from 'react'
import { Button } from '@renderer/components/ui/button'
import { Input } from '@renderer/components/ui/input'
import { Label } from '@renderer/components/ui/label'
import {
    Accordion,
    AccordionContent,
    AccordionItem,
    AccordionTrigger
} from '@renderer/components/ui/accordion'
import { Save, FolderOpen, ImagePlus, Plus, X, MapPin, Loader2 } from 'lucide-react'
import { Separator } from '@renderer/components/ui/separator'
import type { Settings, SettingsInput, BackupStatus } from '@shared/types'
import { toast } from 'sonner'

export function SettingsTab(): React.ReactElement {
    const [settings, setSettings] = useState<Settings | null>(null)
    const [saving, setSaving] = useState(false)
    const [newAccessoryVestido, setNewAccessoryVestido] = useState('')
    const [newAccessoryTerno, setNewAccessoryTerno] = useState('')
    const [newPaymentMethod, setNewPaymentMethod] = useState('')
    const [newPhone, setNewPhone] = useState('')
    const [fetchingCep, setFetchingCep] = useState(false)
    const [backupStatus, setBackupStatus] = useState<BackupStatus | null>(null)
    const [backupLoading, setBackupLoading] = useState(false)
    const [restoreLoading, setRestoreLoading] = useState(false)

    useEffect(() => {
        loadSettings()
    }, [])

    const loadSettings = async () => {
        try {
            const data = await window.api.settingsGet()
            setSettings(data)
            const bStatus = await window.api.backupStatus()
            setBackupStatus(bStatus)
        } catch (err: any) {
            toast.error(err.message || 'Erro ao carregar configurações')
        }
    }

    const handleBackupConnect = async () => {
        try {
            const email = await window.api.backupConnect()
            toast.success(`Conectado como ${email}`)
            const bStatus = await window.api.backupStatus()
            setBackupStatus(bStatus)
        } catch (err: any) {
            toast.error(err.message || 'Erro ao conectar com Google')
        }
    }

    const handleBackupDisconnect = async () => {
        await window.api.backupDisconnect()
        setBackupStatus(prev => prev ? { ...prev, connected: false, email: null } : null)
        toast.success('Desconectado do Google Drive')
    }

    const handleBackupUpload = async () => {
        setBackupLoading(true)
        try {
            await window.api.backupUpload()
            toast.success('Backup enviado ao Google Drive!')
            const bStatus = await window.api.backupStatus()
            setBackupStatus(bStatus)
        } catch (err: any) {
            toast.error(err.message || 'Erro ao fazer backup')
        }
        setBackupLoading(false)
    }

    const handleBackupRestore = async () => {
        if (!confirm('Isso substituirá todos os dados locais pelo backup. Continuar?')) return
        setRestoreLoading(true)
        try {
            await window.api.backupRestore()
            toast.success('Backup restaurado! Reinicie o app para garantir consistência.')
        } catch (err: any) {
            toast.error(err.message || 'Erro ao restaurar backup')
        }
        setRestoreLoading(false)
    }

    const handleScheduleChange = async (days: number) => {
        await window.api.backupSetSchedule(days)
        setBackupStatus(prev => prev ? { ...prev, scheduleDays: days } : null)
    }

    const handleSave = async () => {
        if (!settings) return
        setSaving(true)
        try {
            const input: SettingsInput = {
                companyName: settings.companyName,
                companyLogo: settings.companyLogo,
                companyZip: settings.companyZip,
                companyStreet: settings.companyStreet,
                companyNumber: settings.companyNumber,
                companyComplement: settings.companyComplement,
                companyNeighborhood: settings.companyNeighborhood,
                companyCity: settings.companyCity,
                companyState: settings.companyState,
                companyInstagram: settings.companyInstagram,
                companyPhones: settings.companyPhones,
                companyCnpj: settings.companyCnpj,
                companyRepresentative: settings.companyRepresentative,
                pdfOutputFolder: settings.pdfOutputFolder,
                accessoriesVestido: settings.accessoriesVestido,
                accessoriesTerno: settings.accessoriesTerno,
                paymentMethodOptions: settings.paymentMethodOptions,
                noteNumberSequence: settings.noteNumberSequence
            }
            await window.api.settingsUpdate(input)
            toast.success('Configurações salvas com sucesso!')
        } catch (err: any) {
            toast.error(err.message || 'Erro ao salvar')
        }
        setSaving(false)
    }

    const selectFolder = async () => {
        const folder = await window.api.settingsSelectFolder()
        if (folder && settings) {
            setSettings({ ...settings, pdfOutputFolder: folder })
        }
    }

    const selectLogo = async () => {
        const logoPath = await window.api.settingsSelectLogo()
        if (logoPath && settings) {
            setSettings({ ...settings, companyLogo: logoPath })
        }
    }

    const updateField = (field: keyof Settings, value: any) => {
        if (!settings) return
        setSettings({ ...settings, [field]: value })
    }

    const addToList = (
        field: 'accessoriesVestido' | 'accessoriesTerno' | 'paymentMethodOptions',
        value: string,
        setter: (v: string) => void
    ) => {
        if (!value.trim() || !settings) return
        updateField(field, [...settings[field], value.trim()])
        setter('')
    }

    const removeFromList = (
        field: 'accessoriesVestido' | 'accessoriesTerno' | 'paymentMethodOptions',
        index: number
    ) => {
        if (!settings) return
        updateField(
            field,
            settings[field].filter((_, i) => i !== index)
        )
    }

    const fetchCep = async () => {
        if (!settings) return
        const cleanCep = settings.companyZip.replace(/\D/g, '')
        if (cleanCep.length !== 8) {
            toast.warning('CEP deve ter 8 dígitos')
            return
        }
        setFetchingCep(true)
        try {
            const data = await window.api.viaCepFetch(cleanCep)
            setSettings({
                ...settings,
                companyStreet: data.logradouro || settings.companyStreet,
                companyNeighborhood: data.bairro || settings.companyNeighborhood,
                companyCity: data.localidade || settings.companyCity,
                companyState: data.uf || settings.companyState,
                companyComplement: data.complemento || settings.companyComplement
            })
            toast.success('Endereço preenchido pelo CEP!')
        } catch (err: any) {
            toast.error(err.message || 'CEP não encontrado')
        }
        setFetchingCep(false)
    }

    const addPhone = () => {
        if (!newPhone.trim() || !settings) return
        updateField('companyPhones', [...settings.companyPhones, newPhone.trim()])
        setNewPhone('')
    }

    if (!settings) return <div className="text-center py-12 text-muted-foreground">Carregando...</div>

    return (
        <div className="space-y-6 w-full">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div>
                    <h2 className="text-2xl font-bold">Configurações</h2>
                    <p className="text-muted-foreground">Dados da empresa e preferências do sistema</p>
                </div>
                <Button onClick={handleSave} disabled={saving} className="gap-2 w-full sm:w-auto">
                    <Save className="h-4 w-4" />
                    {saving ? 'Salvando...' : 'Salvar Configurações'}
                </Button>
            </div>

            <Accordion type="single" collapsible className="w-full bg-card rounded-lg border">
                <AccordionItem value="company" className="px-4">
                    <AccordionTrigger>Dados da Empresa</AccordionTrigger>
                    <AccordionContent>
                        <div className="space-y-4 pt-2">
                            <div className="space-y-2">
                                <Label>Nome Fantasia / Razão Social</Label>
                                <Input
                                    value={settings.companyName}
                                    onChange={(e) => updateField('companyName', e.target.value)}
                                    placeholder="Nome da empresa"
                                />
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div className="space-y-2">
                                    <Label>CNPJ</Label>
                                    <Input
                                        value={settings.companyCnpj}
                                        onChange={(e) => {
                                            const raw = e.target.value.replace(/\D/g, '').slice(0, 14)
                                            const formatted = raw
                                                .replace(/^(\d{2})(\d)/, '$1.$2')
                                                .replace(/^(\d{2})\.(\d{3})(\d)/, '$1.$2.$3')
                                                .replace(/\.(\d{3})(\d)/, '.$1/$2')
                                                .replace(/(\d{4})(\d)/, '$1-$2')
                                            updateField('companyCnpj', formatted)
                                        }}
                                        placeholder="00.000.000/0000-00"
                                        maxLength={18}
                                    />
                                </div>
                                <div className="space-y-2">
                                    <Label>Representante Legal</Label>
                                    <Input
                                        value={settings.companyRepresentative}
                                        onChange={(e) => updateField('companyRepresentative', e.target.value)}
                                        placeholder="Nome do representante"
                                    />
                                </div>
                            </div>

                            <div className="space-y-2">
                                <Label>Logo</Label>
                                <div className="flex items-center gap-4">
                                    {settings.companyLogo && (
                                        <img
                                            src={`media:///${settings.companyLogo.replace(/\\/g, '/')}`}
                                            alt="Logo"
                                            className="h-16 w-16 object-contain rounded border"
                                        />
                                    )}
                                    <Button variant="outline" onClick={selectLogo} className="gap-2">
                                        <ImagePlus className="h-4 w-4" />
                                        {settings.companyLogo ? 'Alterar Logo' : 'Selecionar Logo'}
                                    </Button>
                                </div>
                            </div>

                            <Separator />

                            <div className="space-y-4">
                                <Label className="text-base font-semibold">Endereço</Label>
                                <div className="grid grid-cols-3 gap-4">
                                    <div className="space-y-2">
                                        <Label htmlFor="zip">CEP</Label>
                                        <div className="flex gap-2">
                                            <Input
                                                id="zip"
                                                value={settings.companyZip}
                                                onChange={(e) => {
                                                    const raw = e.target.value.replace(/\D/g, '').slice(0, 8)
                                                    const formatted = raw.replace(/^(\d{5})(\d)/, '$1-$2')
                                                    updateField('companyZip', formatted)
                                                }}
                                                placeholder="00000-000"
                                                maxLength={9}
                                                onBlur={() => {
                                                    const clean = settings.companyZip.replace(/\D/g, '')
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
                                        <Label htmlFor="state">UF</Label>
                                        <Input
                                            id="state"
                                            value={settings.companyState}
                                            onChange={(e) => updateField('companyState', e.target.value.toUpperCase().slice(0, 2))}
                                            maxLength={2}
                                            placeholder="SP"
                                        />
                                    </div>
                                    <div className="space-y-2">
                                        <Label htmlFor="city">Cidade</Label>
                                        <Input
                                            id="city"
                                            value={settings.companyCity}
                                            onChange={(e) => updateField('companyCity', e.target.value)}
                                        />
                                    </div>
                                </div>

                                <div className="grid grid-cols-3 gap-4">
                                    <div className="col-span-2 space-y-2">
                                        <Label htmlFor="street">Rua</Label>
                                        <Input
                                            id="street"
                                            value={settings.companyStreet}
                                            onChange={(e) => updateField('companyStreet', e.target.value)}
                                        />
                                    </div>
                                    <div className="space-y-2">
                                        <Label htmlFor="number">Número</Label>
                                        <Input
                                            id="number"
                                            value={settings.companyNumber}
                                            onChange={(e) => updateField('companyNumber', e.target.value)}
                                        />
                                    </div>
                                </div>

                                <div className="grid grid-cols-2 gap-4">
                                    <div className="space-y-2">
                                        <Label htmlFor="complement">Complemento</Label>
                                        <Input
                                            id="complement"
                                            value={settings.companyComplement}
                                            onChange={(e) => updateField('companyComplement', e.target.value)}
                                        />
                                    </div>
                                    <div className="space-y-2">
                                        <Label htmlFor="neighborhood">Bairro</Label>
                                        <Input
                                            id="neighborhood"
                                            value={settings.companyNeighborhood}
                                            onChange={(e) => updateField('companyNeighborhood', e.target.value)}
                                        />
                                    </div>
                                </div>
                            </div>

                            <Separator />

                            <div className="space-y-4">
                                <Label className="text-base font-semibold">Contato</Label>
                                <div className="space-y-2">
                                    <Label>Instagram</Label>
                                    <Input
                                        value={settings.companyInstagram}
                                        onChange={(e) => updateField('companyInstagram', e.target.value)}
                                        placeholder="@suaempresa"
                                    />
                                </div>

                                <div className="space-y-2">
                                    <Label>Telefones</Label>
                                    <div className="flex flex-wrap gap-2 mb-2">
                                        {settings.companyPhones.map((phone, i) => (
                                            <span key={i} className="inline-flex items-center gap-1 bg-secondary px-3 py-1 rounded-full text-sm">
                                                {phone}
                                                <button
                                                    onClick={() => {
                                                        const newPhones = settings.companyPhones.filter((_, idx) => idx !== i)
                                                        updateField('companyPhones', newPhones)
                                                    }}
                                                    className="text-muted-foreground hover:text-foreground"
                                                >
                                                    <X className="h-3 w-3" />
                                                </button>
                                            </span>
                                        ))}
                                    </div>
                                    <div className="flex gap-2">
                                        <Input
                                            value={newPhone}
                                            onChange={(e) => {
                                                const raw = e.target.value.replace(/\D/g, '').slice(0, 11)
                                                let formatted = raw
                                                if (raw.length > 10) {
                                                    formatted = raw.replace(/^(\d{2})(\d{5})(\d{4}).*/, '($1) $2-$3')
                                                } else if (raw.length > 5) {
                                                    formatted = raw.replace(/^(\d{2})(\d{4})(\d{0,4}).*/, '($1) $2-$3')
                                                } else if (raw.length > 2) {
                                                    formatted = raw.replace(/^(\d{2})(\d{0,5}).*/, '($1) $2')
                                                }
                                                setNewPhone(formatted)
                                            }}
                                            placeholder="(00) 00000-0000"
                                            onKeyDown={(e) => {
                                                if (e.key === 'Enter') addPhone()
                                            }}
                                        />
                                        <Button variant="outline" size="icon" onClick={addPhone}>
                                            <Plus className="h-4 w-4" />
                                        </Button>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </AccordionContent>
                </AccordionItem>

                <AccordionItem value="pdf" className="px-4">
                    <AccordionTrigger>Saída de PDFs</AccordionTrigger>
                    <AccordionContent>
                        <div className="flex items-center gap-4 pt-2">
                            <Input value={settings.pdfOutputFolder} readOnly className="flex-1" />
                            <Button variant="outline" onClick={selectFolder} className="gap-2 shrink-0">
                                <FolderOpen className="h-4 w-4" />
                                Alterar
                            </Button>
                        </div>
                    </AccordionContent>
                </AccordionItem>

                <AccordionItem value="accessories-vestido" className="px-4">
                    <AccordionTrigger>Acessórios — Vestidos</AccordionTrigger>
                    <AccordionContent>
                        <div className="space-y-3 pt-2">
                            <div className="flex flex-wrap gap-2">
                                {settings.accessoriesVestido.map((acc, i) => (
                                    <span key={i} className="inline-flex items-center gap-1 bg-secondary px-3 py-1 rounded-full text-sm">
                                        {acc}
                                        <button onClick={() => removeFromList('accessoriesVestido', i)} className="text-muted-foreground hover:text-foreground">
                                            <X className="h-3 w-3" />
                                        </button>
                                    </span>
                                ))}
                            </div>
                            <div className="flex gap-2">
                                <Input
                                    value={newAccessoryVestido}
                                    onChange={(e) => setNewAccessoryVestido(e.target.value)}
                                    placeholder="Novo acessório..."
                                    onKeyDown={(e) => {
                                        if (e.key === 'Enter') addToList('accessoriesVestido', newAccessoryVestido, setNewAccessoryVestido)
                                    }}
                                />
                                <Button variant="outline" size="icon" onClick={() => addToList('accessoriesVestido', newAccessoryVestido, setNewAccessoryVestido)}>
                                    <Plus className="h-4 w-4" />
                                </Button>
                            </div>
                        </div>
                    </AccordionContent>
                </AccordionItem>

                <AccordionItem value="accessories-terno" className="px-4">
                    <AccordionTrigger>Acessórios — Ternos</AccordionTrigger>
                    <AccordionContent>
                        <div className="space-y-3 pt-2">
                            <div className="flex flex-wrap gap-2">
                                {settings.accessoriesTerno.map((acc, i) => (
                                    <span key={i} className="inline-flex items-center gap-1 bg-secondary px-3 py-1 rounded-full text-sm">
                                        {acc}
                                        <button onClick={() => removeFromList('accessoriesTerno', i)} className="text-muted-foreground hover:text-foreground">
                                            <X className="h-3 w-3" />
                                        </button>
                                    </span>
                                ))}
                            </div>
                            <div className="flex gap-2">
                                <Input
                                    value={newAccessoryTerno}
                                    onChange={(e) => setNewAccessoryTerno(e.target.value)}
                                    placeholder="Novo acessório..."
                                    onKeyDown={(e) => {
                                        if (e.key === 'Enter') addToList('accessoriesTerno', newAccessoryTerno, setNewAccessoryTerno)
                                    }}
                                />
                                <Button variant="outline" size="icon" onClick={() => addToList('accessoriesTerno', newAccessoryTerno, setNewAccessoryTerno)}>
                                    <Plus className="h-4 w-4" />
                                </Button>
                            </div>
                        </div>
                    </AccordionContent>
                </AccordionItem>

                <AccordionItem value="payment" className="px-4">
                    <AccordionTrigger>Formas de Pagamento</AccordionTrigger>
                    <AccordionContent>
                        <div className="space-y-3 pt-2">
                            <div className="flex flex-wrap gap-2">
                                {settings.paymentMethodOptions.map((pm, i) => (
                                    <span key={i} className="inline-flex items-center gap-1 bg-secondary px-3 py-1 rounded-full text-sm">
                                        {pm}
                                        <button onClick={() => removeFromList('paymentMethodOptions', i)} className="text-muted-foreground hover:text-foreground">
                                            <X className="h-3 w-3" />
                                        </button>
                                    </span>
                                ))}
                            </div>
                            <div className="flex gap-2">
                                <Input
                                    value={newPaymentMethod}
                                    onChange={(e) => setNewPaymentMethod(e.target.value)}
                                    placeholder="Nova forma de pagamento..."
                                    onKeyDown={(e) => {
                                        if (e.key === 'Enter') addToList('paymentMethodOptions', newPaymentMethod, setNewPaymentMethod)
                                    }}
                                />
                                <Button variant="outline" size="icon" onClick={() => addToList('paymentMethodOptions', newPaymentMethod, setNewPaymentMethod)}>
                                    <Plus className="h-4 w-4" />
                                </Button>
                            </div>
                        </div>
                    </AccordionContent>
                </AccordionItem>

                <AccordionItem value="numbering" className="px-4 border-b-0">
                    <AccordionTrigger>Numeração de Notas</AccordionTrigger>
                    <AccordionContent>
                        <div className="space-y-2 pt-2">
                            <Label>Próximo número da nota</Label>
                            <Input
                                type="number"
                                value={settings.noteNumberSequence}
                                onChange={(e) => updateField('noteNumberSequence', parseInt(e.target.value) || 1)}
                                min={1}
                                className="w-40"
                            />
                        </div>
                    </AccordionContent>
                </AccordionItem>
            </Accordion>

            {/* Backup Google Drive */}
            <div className="mt-6 border rounded-lg p-4 space-y-4">
                <h3 className="font-semibold text-base flex items-center gap-2">
                    ☁️ Backup no Google Drive
                </h3>

                {!backupStatus?.connected ? (
                    <Button onClick={handleBackupConnect} variant="outline">
                        Conectar com Google Drive
                    </Button>
                ) : (
                    <div className="space-y-4">
                        <div className="flex items-center justify-between">
                            <div className="text-sm">
                                <span className="text-green-600 font-medium">● Conectado</span>
                                <span className="text-muted-foreground ml-2">{backupStatus.email}</span>
                            </div>
                            <Button variant="ghost" size="sm" onClick={handleBackupDisconnect}>
                                Desconectar
                            </Button>
                        </div>

                        {backupStatus.lastBackup && (
                            <p className="text-sm text-muted-foreground">
                                Último backup: {new Date(backupStatus.lastBackup).toLocaleString('pt-BR')}
                            </p>
                        )}

                        <div className="flex items-center gap-3">
                            <Label className="text-sm">Periodicidade:</Label>
                            <select
                                className="border rounded px-2 py-1 text-sm"
                                value={backupStatus.scheduleDays}
                                onChange={(e) => handleScheduleChange(Number(e.target.value))}
                            >
                                <option value={0}>Manual</option>
                                <option value={1}>A cada 1 dia</option>
                                <option value={7}>A cada 7 dias</option>
                                <option value={30}>A cada 30 dias</option>
                            </select>
                        </div>

                        <div className="flex gap-3">
                            <Button onClick={handleBackupUpload} disabled={backupLoading} variant="default">
                                {backupLoading ? 'Enviando...' : 'Fazer Backup Agora'}
                            </Button>
                            <Button onClick={handleBackupRestore} disabled={restoreLoading} variant="outline">
                                {restoreLoading ? 'Restaurando...' : 'Restaurar Backup'}
                            </Button>
                        </div>
                    </div>
                )}
            </div>
        </div>
    )
}
