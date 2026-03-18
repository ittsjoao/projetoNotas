# Date Fields (Data evento e Data prova) Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Add "Data evento" and "Data prova" fields to the notes feature — persisted in the DB, shown in the nota PDF, and editable via a dedicated dates card in the form.

**Architecture:** New columns `date_event` and `date_prova` in the `notes` table (auto-migration), propagated through the shared types → IPC handlers → PDF generator → React form. The contract PDF is untouched; all four dates appear in the nota PDF.

**Tech Stack:** Electron + better-sqlite3 + Drizzle ORM, React + Tailwind CSS + shadcn/ui, @react-pdf/renderer.

---

### Task 1: Database — schema + migration

**Files:**
- Modify: `src/shared/schema.ts`
- Modify: `src/main/database.ts`

**Step 1: Add columns to the Drizzle schema**

In `src/shared/schema.ts`, add two nullable text columns to the `notes` table after `contractPdfPath`:

```typescript
dateEvent: text('date_event'),
dateProva: text('date_prova'),
```

**Step 2: Add auto-migration entries**

In `src/main/database.ts`, append to the `noteMigrations` array (around line 99):

```typescript
"ALTER TABLE notes ADD COLUMN date_event TEXT",
"ALTER TABLE notes ADD COLUMN date_prova TEXT",
```

**Step 3: Commit**

```bash
git add src/shared/schema.ts src/main/database.ts
git commit -m "feat: add date_event and date_prova columns to notes table"
```

---

### Task 2: Shared types

**Files:**
- Modify: `src/shared/types.ts`

**Step 1: Add fields to `Note` interface** (after `contractPdfPath: string | null` ~line 60):

```typescript
dateEvent?: string | null
dateProva?: string | null
```

**Step 2: Add fields to `NoteInput` interface** (after `dateTo?: string` ~line 80):

```typescript
dateEvent?: string
dateProva?: string
```

**Step 3: Commit**

```bash
git add src/shared/types.ts
git commit -m "feat: add dateEvent and dateProva to Note and NoteInput types"
```

---

### Task 3: IPC handler — notes:create

**Files:**
- Modify: `src/main/ipc/notes.ts`

**Step 1: Include new fields in the DB insert**

In the `db.insert(notes).values({...})` block (~line 129), add after `createdAt: now`:

```typescript
dateEvent: data.dateEvent || null,
dateProva: data.dateProva || null,
```

**Step 2: Pass new fields to generatePdf**

In the `generatePdf({...})` call (~line 159), add after `dateTo: data.dateTo,`:

```typescript
dateEvent: data.dateEvent,
dateProva: data.dateProva,
```

**Step 3: Commit**

```bash
git add src/main/ipc/notes.ts
git commit -m "feat: persist and pass dateEvent/dateProva in notes:create"
```

---

### Task 4: IPC handler — notes:list and notes:regeneratePdf

**Files:**
- Modify: `src/main/ipc/notes.ts`

**Step 1: Map new fields in notes:list**

In the `rows.map(...)` block (~line 62), add after `clientName: row.client_name,`:

```typescript
dateEvent: row.date_event || null,
dateProva: row.date_prova || null,
```

**Step 2: Pass new fields in notes:regeneratePdf**

In the `generatePdf({...})` call inside `notes:regeneratePdf` (~line 264), add after `generateContract: !!noteRow.contract_pdf_path,`:

```typescript
dateEvent: noteRow.date_event || undefined,
dateProva: noteRow.date_prova || undefined,
```

**Step 3: Commit**

```bash
git add src/main/ipc/notes.ts
git commit -m "feat: propagate dateEvent/dateProva in notes:list and regeneratePdf"
```

---

### Task 5: PDF generation — PdfData type and NoteDocument

**Files:**
- Modify: `src/main/pdf/generate.ts`

**Step 1: Add fields to the `PdfData` interface** (~line 16, after `dateTo?: string`):

```typescript
dateEvent?: string
dateProva?: string
```

**Step 2: Add a date row style to `noteStyles`**

In `noteStyles` (~line 48), add after `noteInfo`:

```typescript
datesSection: {
  marginTop: 10,
  marginBottom: 4,
},
datesRow: {
  flexDirection: 'row',
  gap: 16,
  marginTop: 4,
},
dateCol: {
  flex: 1,
},
dateLabelText: {
  fontSize: 8,
  color: '#666',
  marginBottom: 2,
},
dateValueText: {
  fontSize: 10,
  fontFamily: 'Helvetica-Bold',
},
```

**Step 3: Update `NoteDocument` signature to destructure new fields**

Change (~line 319):
```typescript
function NoteDocument({
  note,
  client,
  settings,
  collaboratorName,
}: PdfData)
```
to:
```typescript
function NoteDocument({
  note,
  client,
  settings,
  collaboratorName,
  dateEvent,
  dateProva,
  dateFrom,
  dateTo,
}: PdfData)
```

**Step 4: Add the DATAS section after the items table**

After the closing of the items table `View` (~line 497, after the `),` that closes the table), insert:

```typescript
// Dates section
React.createElement(
  Text,
  { style: noteStyles.sectionTitle },
  'DATAS',
),
React.createElement(
  View,
  { style: noteStyles.datesRow },
  React.createElement(
    View,
    { style: noteStyles.dateCol },
    React.createElement(Text, { style: noteStyles.dateLabelText }, 'Data evento'),
    React.createElement(
      Text,
      { style: noteStyles.dateValueText },
      dateEvent ? new Date(dateEvent).toLocaleDateString('pt-BR') : '___/___/______',
    ),
  ),
  React.createElement(
    View,
    { style: noteStyles.dateCol },
    React.createElement(Text, { style: noteStyles.dateLabelText }, 'Data prova'),
    React.createElement(
      Text,
      { style: noteStyles.dateValueText },
      dateProva ? new Date(dateProva).toLocaleDateString('pt-BR') : '___/___/______',
    ),
  ),
  React.createElement(
    View,
    { style: noteStyles.dateCol },
    React.createElement(Text, { style: noteStyles.dateLabelText }, 'Data retirada'),
    React.createElement(
      Text,
      { style: noteStyles.dateValueText },
      dateFrom ? new Date(dateFrom).toLocaleDateString('pt-BR') : '___/___/______',
    ),
  ),
  React.createElement(
    View,
    { style: noteStyles.dateCol },
    React.createElement(Text, { style: noteStyles.dateLabelText }, 'Data devolução'),
    React.createElement(
      Text,
      { style: noteStyles.dateValueText },
      dateTo ? new Date(dateTo).toLocaleDateString('pt-BR') : '___/___/______',
    ),
  ),
),
```

**Step 5: Commit**

```bash
git add src/main/pdf/generate.ts
git commit -m "feat: add DATAS section to nota PDF with all four date fields"
```

---

### Task 6: React form UI — NotesTab.tsx

**Files:**
- Modify: `src/renderer/src/components/notes/NotesTab.tsx`

**Step 1: Add new state variables**

After `const [dateTo, setDateTo] = useState('')` (~line 37), add:

```typescript
const [dateEvent, setDateEvent] = useState('')
const [dateProva, setDateProva] = useState('')
```

**Step 2: Remove the `{generateContract && (...)}` date block**

Delete the entire block (~lines 457–478):
```tsx
{generateContract && (
  <div className="flex flex-col sm:flex-row gap-4 pl-0 sm:pl-7">
    ...Data retirada / Data devolução inputs...
  </div>
)}
```

**Step 3: Add the new Datas card**

Insert a new `<Card>` between the Acessórios card and the Forma de Pagamento card (~after line 412):

```tsx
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
```

**Step 4: Pass new fields in notesCreate call**

In `handleSubmit` (~line 153), add after `dateTo: dateTo || undefined`:

```typescript
dateEvent: dateEvent || undefined,
dateProva: dateProva || undefined,
```

**Step 5: Reset new fields after submit**

In the reset block (~line 185), add after `setDateTo('')`:

```typescript
setDateEvent('')
setDateProva('')
```

**Step 6: Commit**

```bash
git add src/renderer/src/components/notes/NotesTab.tsx
git commit -m "feat: add Datas card with all four date fields to note form"
```

---

### Task 7: Build and verify

**Step 1: Build the project**

```bash
npm run build
```
Expected: no TypeScript errors.

**Step 2: Run in dev mode and test**

```bash
npm run dev
```

Manual verification checklist:
- [ ] Card "Datas" aparece com 4 campos entre Acessórios e Forma de Pagamento
- [ ] Os campos funcionam independente do checkbox "Gerar contrato"
- [ ] Criar uma nota com todas as datas preenchidas → PDF da nota exibe a seção DATAS corretamente
- [ ] Criar uma nota com "Data evento" e "Data prova" em branco → PDF exibe `___/___/______` nesses campos
- [ ] O contrato PDF não exibe a seção DATAS (inalterado)
- [ ] `notesRegeneratePdf` re-gera a nota com as datas corretas
