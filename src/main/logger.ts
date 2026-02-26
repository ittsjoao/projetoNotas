import { app } from 'electron'
import fs from 'fs'
import path from 'path'

type LogLevel = 'INFO' | 'WARN' | 'ERROR' | 'DEBUG'

interface LogEntry {
    timestamp: string
    level: LogLevel
    operation: string
    details: any
    duration?: number
}

class Logger {
    private logFile: string

    constructor() {
        const logDir = path.join(app.getPath('userData'), 'logs')
        if (!fs.existsSync(logDir)) {
            fs.mkdirSync(logDir, { recursive: true })
        }

        const today = new Date().toISOString().split('T')[0]
        this.logFile = path.join(logDir, `app-${today}.log`)
    }

    private formatLog(entry: LogEntry): string {
        return JSON.stringify(entry) + '\n'
    }

    private writeLog(entry: LogEntry) {
        try {
            fs.appendFileSync(this.logFile, this.formatLog(entry))
        } catch (error) {
            console.error('Failed to write log:', error)
        }
    }

    log(level: LogLevel, operation: string, details: any, duration?: number) {
        const entry: LogEntry = {
            timestamp: new Date().toISOString(),
            level,
            operation,
            details,
            duration
        }

        // Console output
        const message = `[${entry.timestamp}] ${level} ${operation}`
        switch (level) {
            case 'ERROR':
                console.error(message, details)
                break
            case 'WARN':
                console.warn(message, details)
                break
            case 'DEBUG':
                console.debug(message, details)
                break
            default:
                console.log(message, details)
        }

        // File output
        this.writeLog(entry)
    }

    info(operation: string, details: any, duration?: number) {
        this.log('INFO', operation, details, duration)
    }

    warn(operation: string, details: any, duration?: number) {
        this.log('WARN', operation, details, duration)
    }

    error(operation: string, details: any, duration?: number) {
        this.log('ERROR', operation, details, duration)
    }

    debug(operation: string, details: any, duration?: number) {
        this.log('DEBUG', operation, details, duration)
    }

    // Helper for timing operations
    time(operation: string, fn: () => any): any {
        const start = Date.now()
        try {
            const result = fn()
            const duration = Date.now() - start
            this.info(operation, { status: 'success', result }, duration)
            return result
        } catch (error) {
            const duration = Date.now() - start
            this.error(operation, { status: 'error', error: error.message, stack: error.stack }, duration)
            throw error
        }
    }

    // Helper for async operations
    async timeAsync(operation: string, fn: () => Promise<any>): Promise<any> {
        const start = Date.now()
        try {
            const result = await fn()
            const duration = Date.now() - start
            this.info(operation, { status: 'success', result }, duration)
            return result
        } catch (error) {
            const duration = Date.now() - start
            this.error(operation, { status: 'error', error: error.message, stack: error.stack }, duration)
            throw error
        }
    }
}

export const logger = new Logger()