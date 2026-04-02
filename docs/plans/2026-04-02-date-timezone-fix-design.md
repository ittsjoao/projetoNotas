# Design: Correção de Bug de Timezone nas Datas da Nota

**Data:** 2026-04-02
**Arquivo afetado:** `src/main/pdf/generate.ts`

## Problema

Datas inseridas no app aparecem um dia anterior na nota/contrato gerada. Exemplo: data do evento 29/04/2026 aparece como 28/04/2026 no PDF.

## Causa Raiz

O input HTML `type="date"` retorna strings no formato `YYYY-MM-DD`. Ao instanciar `new Date("2026-04-29")`, o JavaScript interpreta como meia-noite UTC (00:00:00 UTC). Com o fuso horário de Brasília (UTC-3), isso equivale a 21:00 do dia anterior. O método `toLocaleDateString("pt-BR")` então exibe a data errada.

## Pontos Afetados

Todos em `src/main/pdf/generate.ts`:

1. Função `formatDate` (linha ~336) — usada no contrato
2. `dateEvent` inline no `NoteDocument` (linha ~541)
3. `dateProva` inline no `NoteDocument` (linha ~551)
4. `dateFrom` inline no `NoteDocument` (linha ~561)
5. `dateTo` inline no `NoteDocument` (linha ~571)

## Solução Escolhida (Opção A)

Parse manual da string `YYYY-MM-DD`, sem instanciar `Date`:

```typescript
function formatDate(d: string): string {
  if (!d) return "___/___/______";
  const [year, month, day] = d.split('-');
  return `${day}/${month}/${year}`;
}
```

Os 4 usos inline no `NoteDocument` passam a reutilizar `formatDate(x)` em vez de `new Date(x).toLocaleDateString('pt-BR')`.

## Trade-offs

| Opção | Descrição | Decisão |
|-------|-----------|---------|
| A — Parse manual | Split por `-`, sem `Date` | **Escolhida** |
| B — `T00:00:00` | Força meia-noite local | Rejeitada (depende do ambiente) |
| C — Métodos UTC | `getUTCDate()` etc. | Rejeitada (verboso, confuso) |

## Escopo e Risco

- Apenas `generate.ts`, apenas formatação de exibição no PDF
- Risco mínimo — não altera armazenamento nem lógica de negócio
