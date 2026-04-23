import { resolve } from 'path'
import { defineConfig, externalizeDepsPlugin } from 'electron-vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
    main: {
        build: {
            lib: {
                entry: resolve('src/main/index.ts')
            }
        },
        plugins: [externalizeDepsPlugin({ exclude: ['@react-pdf/renderer', 'react', 'react-dom', 'react/jsx-runtime'] })],
        resolve: {
            alias: {
                '@shared': resolve('src/shared')
            }
        }
    },
    preload: {
        plugins: [externalizeDepsPlugin()],
        resolve: {
            alias: {
                '@shared': resolve('src/shared')
            }
        }
    },
    renderer: {
        resolve: {
            alias: {
                '@renderer': resolve('src/renderer/src'),
                '@shared': resolve('src/shared')
            }
        },
        plugins: [react()]
    }
})
