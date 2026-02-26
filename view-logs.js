#!/usr/bin/env node

// Script para visualizar logs da aplicação
const fs = require('fs')
const path = require('path')
const os = require('os')

const logsDir = path.join(os.homedir(), '.config', 'aluguel-notas', 'logs')

function formatLog(logLine) {
    try {
        const entry = JSON.parse(logLine)
        const time = new Date(entry.timestamp).toLocaleTimeString('pt-BR')
        const level = entry.level.padEnd(5)
        const operation = entry.operation.padEnd(25)
        const details = JSON.stringify(entry.details)
        const duration = entry.duration ? ` (${entry.duration}ms)` : ''

        return `[${time}] ${level} ${operation} ${details}${duration}`
    } catch (error) {
        return logLine.trim()
    }
}

function watchLogs() {
    console.log('🔍 Procurando logs em:', logsDir)

    if (!fs.existsSync(logsDir)) {
        console.log('❌ Diretório de logs não encontrado. Execute o app primeiro.')
        return
    }

    const today = new Date().toISOString().split('T')[0]
    const logFile = path.join(logsDir, `app-${today}.log`)

    console.log('📄 Arquivo de log:', logFile)

    if (!fs.existsSync(logFile)) {
        console.log('⚠️  Arquivo de log de hoje não encontrado.')

        // List available log files
        const files = fs.readdirSync(logsDir).filter(f => f.endsWith('.log'))
        if (files.length > 0) {
            console.log('📋 Arquivos disponíveis:')
            files.forEach(f => console.log('  -', f))
        }
        return
    }

    // Show existing logs
    console.log('📖 Logs existentes:')
    console.log('=' * 80)

    const content = fs.readFileSync(logFile, 'utf8')
    const lines = content.split('\n').filter(Boolean)

    lines.forEach(line => {
        console.log(formatLog(line))
    })

    console.log('=' * 80)
    console.log('👀 Assistindo novos logs... (Ctrl+C para sair)')

    // Watch for new logs
    let lastSize = fs.statSync(logFile).size

    const interval = setInterval(() => {
        const stats = fs.statSync(logFile)
        if (stats.size > lastSize) {
            const stream = fs.createReadStream(logFile, { start: lastSize })
            stream.on('data', (chunk) => {
                const newLines = chunk.toString().split('\n').filter(Boolean)
                newLines.forEach(line => {
                    console.log(formatLog(line))
                })
            })
            lastSize = stats.size
        }
    }, 500)

    process.on('SIGINT', () => {
        clearInterval(interval)
        console.log('\n👋 Parando visualização de logs.')
        process.exit(0)
    })
}

// CLI options
const args = process.argv.slice(2)

if (args.includes('--help') || args.includes('-h')) {
    console.log(`
Uso: node view-logs.js [opções]

Opções:
  --help, -h     Mostra esta ajuda
  --tail, -t     Mostra apenas logs recentes (últimas 50 linhas)
  --filter, -f   Filtra logs por padrão (ex: --filter "CLIENT_")

Exemplos:
  node view-logs.js              # Mostra todos os logs e fica assistindo
  node view-logs.js --tail       # Mostra últimas 50 linhas
  node view-logs.js --filter="DELETE"  # Filtra por operações de DELETE
`)
    process.exit(0)
}

watchLogs()