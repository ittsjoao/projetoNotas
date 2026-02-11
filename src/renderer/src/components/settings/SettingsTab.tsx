import React, { useState, useEffect } from 'react'
import { Button } from '@renderer/components/ui/button'
import { Input } from '@renderer/components/ui/input'
import { Label } from '@renderer/components/ui/label'
import { Card, CardContent, CardHeader, CardTitle } from '@renderer/components/ui/card'
import { Save, FolderOpen, ImagePlus, Plus, X } from 'lucide-react'
import type { Settings, SettingsInput } from '@shared/types'
import { toast } from 'sonner'

export function SettingsTab(): React.ReactElement {
    const [settings, setSettings] = useState<Settings | null>(null)
    const [saving, setSaving] = useState(false)
    const [newAccessoryVestido, setNewAccessoryVestido] = useState('')
    const [newAccessoryTerno, setNewAccessoryTerno] = useState('')
    const [newPaymentMethod, setNewPaymentMethod] = useState('')

    useEffect(() => {
        loadSettings()
    }, [])

    const loadSettings = async () => {
        try {
            const data = await window.api.settingsGet()
            setSettings(data)
        } catch (err: any) {
            toast.error(err.message || 'Erro ao carregar configurações')
        }
    }

    const handleSave = async () => {
        if (!settings) return
        setSaving(true)
        try {
            const input: SettingsInput = {
                companyName: settings.companyName,
                companyLogo: settings.companyLogo,
                companyAddress: settings.companyAddress,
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

    if (!settings) return <div className="text-center py-12 text-muted-foreground">Carregando...</div>

    return (
        <div className="space-y-6 max-w-3xl">
            <div className="flex items-center justify-between">
                <div>
                    <h2 className="text-2xl font-bold">Configurações</h2>
                    <p className="text-muted-foreground">Dados da empresa e preferências do sistema</p>
                </div>
                <Button onClick={handleSave} disabled={saving} className="gap-2">
                    <Save className="h-4 w-4" />
                    {saving ? 'Salvando...' : 'Salvar Configurações'}
                </Button>
            </div>

            {/* Dados da Empresa */}
            <Card>
                <CardHeader>
                    <CardTitle className="text-lg">Dados da Empresa</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                    <div className="space-y-2">
                        <Label>Nome Fantasia / Razão Social</Label>
                        <Input
                            value={settings.companyName}
                            onChange={(e) => updateField('companyName', e.target.value)}
                            placeholder="Nome da empresa"
                        />
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                            <Label>CNPJ</Label>
                            <Input
                                value={settings.companyCnpj}
                                onChange={(e) => updateField('companyCnpj', e.target.value)}
                                placeholder="00.000.000/0000-00"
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
                                    src={`file://${settings.companyLogo}`}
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

                    <div className="space-y-2">
                        <Label>Endereço Completo</Label>
                        <Input
                            value={settings.companyAddress}
                            onChange={(e) => updateField('companyAddress', e.target.value)}
                            placeholder="Rua..., Nº..., Bairro..., Cidade/UF"
                        />
                    </div>

                    <div className="grid grid-cols-2 gap-4">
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
                            <Input
                                value={settings.companyPhones}
                                onChange={(e) => updateField('companyPhones', e.target.value)}
                                placeholder="(00) 00000-0000"
                            />
                        </div>
                    </div>
                </CardContent>
            </Card>

            {/* Pasta PDF */}
            <Card>
                <CardHeader>
                    <CardTitle className="text-lg">Saída de PDFs</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                    <div className="flex items-center gap-4">
                        <Input value={settings.pdfOutputFolder} readOnly className="flex-1" />
                        <Button variant="outline" onClick={selectFolder} className="gap-2 shrink-0">
                            <FolderOpen className="h-4 w-4" />
                            Alterar
                        </Button>
                    </div>
                </CardContent>
            </Card>

            {/* Acessórios Vestido */}
            <Card>
                <CardHeader>
                    <CardTitle className="text-lg">Acessórios — Vestidos</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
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
                </CardContent>
            </Card>

            {/* Acessórios Terno */}
            <Card>
                <CardHeader>
                    <CardTitle className="text-lg">Acessórios — Ternos</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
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
                </CardContent>
            </Card>

            {/* Formas de Pagamento */}
            <Card>
                <CardHeader>
                    <CardTitle className="text-lg">Formas de Pagamento</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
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
                </CardContent>
            </Card>

            {/* Numeração */}
            <Card>
                <CardHeader>
                    <CardTitle className="text-lg">Numeração de Notas</CardTitle>
                </CardHeader>
                <CardContent>
                    <div className="space-y-2">
                        <Label>Próximo número da nota</Label>
                        <Input
                            type="number"
                            value={settings.noteNumberSequence}
                            onChange={(e) => updateField('noteNumberSequence', parseInt(e.target.value) || 1)}
                            min={1}
                            className="w-40"
                        />
                    </div>
                </CardContent>
            </Card>
        </div>
    )
}
