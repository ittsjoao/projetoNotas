# Date Timezone Fix Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Corrigir bug onde datas inseridas no app aparecem um dia anterior no PDF gerado.

**Architecture:** Substituir todos os usos de `new Date(string).toLocaleDateString('pt-BR')` por parse manual da string `YYYY-MM-DD`, evitando interpretação UTC. Os 4 usos inline no `NoteDocument` passam a reutilizar a função `formatDate` já existente.

**Tech Stack:** TypeScript, React PDF (`@react-pdf/renderer`), Electron (processo main)

---

### Task 1: Corrigir função `formatDate` e 4 usos inline em `generate.ts`

**Files:**
- Modify: `src/main/pdf/generate.ts:334-338` (função `formatDate`)
- Modify: `src/main/pdf/generate.ts:541` (dateEvent inline)
- Modify: `src/main/pdf/generate.ts:551` (dateProva inline)
- Modify: `src/main/pdf/generate.ts:561` (dateFrom inline)
- Modify: `src/main/pdf/generate.ts:571` (dateTo inline)

**Step 1: Alterar a função `formatDate`**

Localizar (linhas 334–338):
```typescript
function formatDate(d: string): string {
  if (!d) return "___/___/______";
  const date = new Date(d);
  return date.toLocaleDateString("pt-BR");
}
```

Substituir por:
```typescript
function formatDate(d: string): string {
  if (!d) return "___/___/______";
  const [year, month, day] = d.split('-');
  return `${day}/${month}/${year}`;
}
```

**Step 2: Substituir os 4 usos inline no `NoteDocument`**

Localizar e substituir cada ocorrência abaixo (todas dentro do bloco de datas do `NoteDocument`):

```typescript
// ANTES
dateEvent ? new Date(dateEvent).toLocaleDateString('pt-BR') : '___/___/______'
// DEPOIS
dateEvent ? formatDate(dateEvent) : '___/___/______'

// ANTES
dateProva ? new Date(dateProva).toLocaleDateString('pt-BR') : '___/___/______'
// DEPOIS
dateProva ? formatDate(dateProva) : '___/___/______'

// ANTES
dateFrom ? new Date(dateFrom).toLocaleDateString('pt-BR') : '___/___/______'
// DEPOIS
dateFrom ? formatDate(dateFrom) : '___/___/______'

// ANTES
dateTo ? new Date(dateTo).toLocaleDateString('pt-BR') : '___/___/______'
// DEPOIS
dateTo ? formatDate(dateTo) : '___/___/______'
```

**Step 3: Build para verificar ausência de erros de TypeScript**

```bash
npm run build
```
Esperado: build sem erros de tipo.

**Step 4: Validação manual**

1. Rodar o app: `npm run dev`
2. Criar uma nota com **Data evento = 29/04/2026** (e preencher as demais datas)
3. Abrir o PDF gerado
4. Verificar que todas as datas aparecem **exatamente** como inseridas (29/04/2026, não 28/04/2026)

**Step 5: Commit**

```bash
git add src/main/pdf/generate.ts
git commit -m "fix: correct date timezone bug in PDF generation

Dates from HTML date inputs (YYYY-MM-DD) were being parsed as UTC
midnight by new Date(), which shifted them one day back in BRT (UTC-3).
Replace with manual string split to avoid any timezone interpretation."
```
