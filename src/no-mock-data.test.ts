import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

function findSourceFiles(dir: string): string[] {
  let results: string[] = []
  if (!fs.existsSync(dir)) return results
  const entries = fs.readdirSync(dir, { withFileTypes: true })
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      results = results.concat(findSourceFiles(fullPath))
    } else if (
      entry.isFile() &&
      /\.(jsx?|tsx?)$/.test(entry.name) &&
      !entry.name.endsWith('.test.ts') &&
      !entry.name.endsWith('.test.tsx') &&
      !entry.name.endsWith('.test.js')
    ) {
      results.push(fullPath)
    }
  }
  return results
}

describe('Production Rule: Zero Mock Data or Hardcoded Credential Imports Anywhere', () => {
  it('enforces that no production file imports mock/seed data or hardcoded credentials', { timeout: 30000 }, () => {
    const allFiles = [
      ...findSourceFiles(path.resolve(process.cwd(), 'src/features')),
      ...findSourceFiles(path.resolve(process.cwd(), 'src/components')),
      ...findSourceFiles(path.resolve(process.cwd(), 'src/services')),
      ...findSourceFiles(path.resolve(process.cwd(), 'src/store')),
    ]
    expect(allFiles.length).toBeGreaterThan(150)

    const violations: Array<{ file: string; line: number; text: string }> = []
    const forbiddenImportTokens = [
      'mockData',
      'mock-data',
      'faker',
      'initialServiceData',
      'initialScheduleData',
      'historicalPerformanceData',
      'data/demo',
      'config/demo',
    ]

    for (const file of allFiles) {
      const content = fs.readFileSync(file, 'utf8')
      const lines = content.split('\n')

      lines.forEach((lineText, index) => {
        const trimmed = lineText.trim()
        if (
          (trimmed.startsWith('import ') || trimmed.includes('require(')) &&
          forbiddenImportTokens.some((tok) => trimmed.includes(tok))
        ) {
          violations.push({
            file: path.relative(process.cwd(), file),
            line: index + 1,
            text: trimmed,
          })
        }
        if (trimmed.includes('DEMO_CREDENTIALS') || trimmed.includes('DEMO_ACCOUNTS')) {
          violations.push({
            file: path.relative(process.cwd(), file),
            line: index + 1,
            text: trimmed,
          })
        }
      })
    }

    if (violations.length > 0) {
      console.error('Found prohibited mock data or hardcoded credential references:', violations)
    }

    expect(violations).toEqual([])
  })

  it('strictly forbids mock data imports, SEED_ definitions, and fake datasets across roles', () => {
    const adminFinanceFiles = [
      ...findSourceFiles(path.resolve(process.cwd(), 'src/features/admin')),
      ...findSourceFiles(path.resolve(process.cwd(), 'src/features/finance')),
      ...findSourceFiles(path.resolve(process.cwd(), 'src/features/store-manager')),
    ]
    expect(adminFinanceFiles.length).toBeGreaterThan(25)

    const violations: Array<{ file: string; line: number; issue: string; text: string }> = []

    for (const file of adminFinanceFiles) {
      const content = fs.readFileSync(file, 'utf8')
      const lines = content.split('\n')

      lines.forEach((lineText, index) => {
        const trimmed = lineText.trim()

        if (
          (trimmed.startsWith('import ') || trimmed.includes('require(')) &&
          (trimmed.includes('mock-data') || trimmed.includes('mockData') || trimmed.includes('faker') || trimmed.includes('Seed'))
        ) {
          violations.push({
            file: path.relative(process.cwd(), file),
            line: index + 1,
            issue: 'Prohibited mock/seed import',
            text: trimmed,
          })
        }

        if (trimmed.startsWith('const SEED_') || trimmed.startsWith('export const SEED_')) {
          violations.push({
            file: path.relative(process.cwd(), file),
            line: index + 1,
            issue: 'Hardcoded SEED_ dataset constant defined in production role view',
            text: trimmed,
          })
        }
      })
    }

    if (violations.length > 0) {
      console.error('Violations of live data rules:', violations)
    }

    expect(violations).toEqual([])
  })
})
