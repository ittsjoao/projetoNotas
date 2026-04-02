# Design: Backup Google Drive

**Data:** 2026-04-02

## Objetivo

Permitir que o usuário faça backup e restauração do banco de dados do app no Google Drive, com autenticação OAuth2 e agendamento configurável.

## Contexto

O app usa SQLite (`userData/aluguel-notas.db`) como único repositório de dados. Todo o estado (clientes, notas, colaboradores, configurações) está nesse arquivo. O backup consiste em fazer upload desse arquivo para o Google Drive do usuário.

## Decisões

- **Serviço:** Google Drive
- **Auth:** OAuth2 PKCE para desktop (fluxo via browser + servidor local temporário)
- **Versões:** apenas 1 (mais recente — sobrescreve sempre o mesmo arquivo)
- **Periodicidade:** manual + agendamento configurável (0 = manual, 1, 7 ou 30 dias)
- **Trigger automático:** verificação no startup do app

## Arquitetura

### Arquivos

| Ação | Arquivo |
|------|---------|
| Criar | `src/main/ipc/backup.ts` |
| Modificar | `src/main/index.ts` — registrar handlers e checar agenda no startup |
| Modificar | `src/renderer/src/components/settings/SettingsTab.tsx` — nova seção |
| Modificar | `src/shared/types.ts` — tipos `BackupStatus` |
| BD | Novas colunas `backup_schedule_days INTEGER DEFAULT 0` e `backup_last_at TEXT` na tabela `settings` |

### Dependências

```bash
npm install googleapis
```

### Fluxo OAuth2

1. Usuário clica "Conectar Google"
2. App gera PKCE (code_verifier + code_challenge)
3. Abre browser com URL de autorização do Google (scope: `drive.file`)
4. Sobe servidor HTTP local em porta aleatória para capturar callback
5. Troca `code` por `access_token` + `refresh_token`
6. Salva tokens em `userData/google-tokens.json`
7. Desconectar = apagar esse arquivo

### IPC Handlers (`src/main/ipc/backup.ts`)

| Handler | Descrição |
|---------|-----------|
| `backup:status` | `{ connected, email, lastBackup, scheduleDays }` |
| `backup:connect` | Inicia OAuth2, retorna email |
| `backup:disconnect` | Apaga tokens |
| `backup:upload` | Upload do `.db` para Drive (cria ou sobrescreve `aluguel-notas-backup.db`) |
| `backup:restore` | Download do `.db`, fecha banco, substitui arquivo, reabre |
| `backup:setSchedule` | Salva intervalo em dias no settings |

### Agendamento (startup em `src/main/index.ts`)

```
se scheduleDays > 0 E conectado E (agora - lastBackup) >= scheduleDays * 86400000:
    backup:upload()
    notificação do sistema: "Backup automático realizado"
```

## UI — Nova seção em Configurações

**Quando conectado:**
```
● Conectado como: email@gmail.com          [Desconectar]
Último backup: 01/04/2026 às 14:32
Periodicidade: [A cada 7 dias ▼]   (Manual / 1 dia / 7 dias / 30 dias)
[Fazer Backup Agora]    [Restaurar Backup]
```

**Quando desconectado:**
```
[Conectar com Google Drive]
```

## Setup do Desenvolvedor (uma vez)

1. Acessar [console.cloud.google.com](https://console.cloud.google.com)
2. Criar projeto → Habilitar **Google Drive API**
3. Criar credencial tipo **"Aplicativo para computador"**
4. Copiar `client_id` e `client_secret` para constantes em `backup.ts`
5. Adicionar `http://localhost` como URI de redirecionamento autorizado

## Riscos e Mitigações

| Risco | Mitigação |
|-------|-----------|
| Restauração corrompe BD | Fazer cópia local antes de substituir |
| Token expirado | Usar refresh_token automaticamente via googleapis |
| Porta local ocupada | Tentar portas sequenciais até achar uma livre |
| App offline durante backup agendado | Tratar erro silenciosamente, tentar no próximo startup |
