import { defineConfig } from 'drizzle-kit'

// This config is used by drizzle-kit CLI for generating migrations
// The actual DB path at runtime is in src/main/database.ts
export default defineConfig({
    schema: './src/shared/schema.ts',
    out: './drizzle',
    dialect: 'sqlite',
    dbCredentials: {
        url: './dev.db'
    }
})
