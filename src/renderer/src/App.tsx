import React from 'react'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@renderer/components/ui/tabs'
import { ClientsTab } from '@renderer/components/clients/ClientsTab'
import { CollaboratorsTab } from '@renderer/components/collaborators/CollaboratorsTab'
import { NotesTab } from '@renderer/components/notes/NotesTab'
import { HistoryTab } from '@renderer/components/history/HistoryTab'
import { SettingsTab } from '@renderer/components/settings/SettingsTab'
import { FileText, Clock, Users, UserCog, Settings } from 'lucide-react'
import { Toaster } from 'sonner'

export default function App(): React.ReactElement {
    return (
        <div className="h-screen flex flex-col bg-background">
            <Toaster position="top-right" richColors closeButton />

            {/* Header */}
            <header className="border-b px-6 py-3 flex items-center gap-3 bg-card/50 backdrop-blur">
                <FileText className="h-6 w-6 text-primary" />
                <h1 className="text-lg font-semibold">Aluguel Notas</h1>
                <span className="text-xs text-muted-foreground">Sistema de Locação</span>
            </header>

            {/* Main with Tabs */}
            <Tabs defaultValue="notes" className="flex-1 flex flex-col overflow-hidden">
                <div className="border-b px-6 pt-2 py-2 bg-card/30">
                    <TabsList className="h-10">
                        <TabsTrigger value="notes" className="gap-2">
                            <FileText className="h-4 w-4" />
                            Criar Nota
                        </TabsTrigger>
                        <TabsTrigger value="history" className="gap-2">
                            <Clock className="h-4 w-4" />
                            Histórico
                        </TabsTrigger>
                        <TabsTrigger value="clients" className="gap-2">
                            <Users className="h-4 w-4" />
                            Clientes
                        </TabsTrigger>
                        <TabsTrigger value="collaborators" className="gap-2">
                            <UserCog className="h-4 w-4" />
                            Colaboradores
                        </TabsTrigger>
                        <TabsTrigger value="settings" className="gap-2">
                            <Settings className="h-4 w-4" />
                            Configurações
                        </TabsTrigger>
                    </TabsList>
                </div>

                <div className="flex-1 overflow-auto p-6">
                    <TabsContent value="notes" className="mt-0 h-full">
                        <NotesTab />
                    </TabsContent>
                    <TabsContent value="history" className="mt-0 h-full">
                        <HistoryTab />
                    </TabsContent>
                    <TabsContent value="clients" className="mt-0 h-full">
                        <ClientsTab />
                    </TabsContent>
                    <TabsContent value="collaborators" className="mt-0 h-full">
                        <CollaboratorsTab />
                    </TabsContent>
                    <TabsContent value="settings" className="mt-0 h-full">
                        <SettingsTab />
                    </TabsContent>
                </div>
            </Tabs>
        </div>
    )
}
