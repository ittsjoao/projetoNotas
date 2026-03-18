# Design: Novos campos de data na nota (Data evento e Data prova)

**Data:** 2026-03-17

## Contexto

O formulário de criação de notas já possui "Data retirada" (`dateFrom`) e "Data devolução" (`dateTo`), usadas exclusivamente no contrato PDF. O usuário precisa de dois novos campos — "Data evento" e "Data prova" — visíveis na nota PDF, além de reorganizar todos os 4 campos em uma seção dedicada sempre visível no formulário.

## Decisões de design

- **Abordagem:** colunas novas no banco (`date_event`, `date_prova`) com auto-migration.
- **Visibilidade no formulário:** seção "Datas" sempre visível (não aninhada ao checkbox de contrato).
- **PDF nota:** exibe todos os 4 campos; campos vazios mostram `___/___/______`.
- **PDF contrato:** sem alteração — continua usando só `dateFrom`/`dateTo`.

## Mudanças por camada

### 1. Banco de dados — `src/main/database.ts`
Adicionar ao array `noteMigrations`:
```typescript
"ALTER TABLE notes ADD COLUMN date_event TEXT",
"ALTER TABLE notes ADD COLUMN date_prova TEXT",
```

### 2. Tipos compartilhados — `src/shared/types.ts`
```typescript
// Note
dateEvent?: string | null
dateProva?: string | null

// NoteInput
dateEvent?: string
dateProva?: string
```

### 3. IPC — `src/main/ipc/notes.ts`
- **`notes:create`:** incluir `dateEvent` e `dateProva` no `.values({...})` do insert e no objeto passado a `generatePdf`.
- **`notes:regeneratePdf`:** ler `noteRow.date_event` e `noteRow.date_prova` e repassar ao `generatePdf`.
- **`notes:list`:** mapear `dateEvent: row.date_event` e `dateProva: row.date_prova` no resultado.

### 4. PDF — `src/main/pdf/generate.ts`
- Adicionar `dateEvent?: string` e `dateProva?: string` à interface `PdfData`.
- Em `NoteDocument`, inserir seção "DATAS" logo após a tabela de itens com 4 campos em linha:
  - Data evento | Data prova | Data retirada | Data devolução
  - Campos vazios exibem `___/___/______`.
- `ContractDocumentPdf` não é alterado.

### 5. Formulário — `src/renderer/src/components/notes/NotesTab.tsx`
- Adicionar estados: `dateEvent`, `dateProva` (string, iniciam em `''`).
- Criar novo `Card` "Datas" entre Acessórios e Forma de Pagamento:
  - 4 inputs `type="date"` em linha (grid 4 colunas md, 2x2 sm, 1 col mobile).
  - Labels: "Data evento", "Data prova", "Data retirada", "Data devolução".
- Remover o bloco `{generateContract && (...)}` que continha `dateFrom`/`dateTo`.
- Passar `dateEvent` e `dateProva` no `notesCreate(...)`.
- Resetar `dateEvent` e `dateProva` após submit.

## Layout do card de datas (desktop)

```
┌──────────────────────────────────────────────────────────────┐
│ Datas                                                        │
│                                                              │
│  Data evento    Data prova    Data retirada   Data devolução │
│  [__________]  [__________]  [__________]    [__________]   │
└──────────────────────────────────────────────────────────────┘
```

## Layout da seção no PDF da nota

```
DATAS
Data evento      Data prova      Data retirada   Data devolução
14/03/2026       ___/___/______  15/03/2026      20/03/2026
```
