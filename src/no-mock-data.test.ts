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

describe('Phase 3 Rule: Zero Mock Data Imports in Production UI Components and Pages', () => {
  it('enforces that no production page, modal, view, or chart imports mock-data or mockData', { timeout: 30000 }, () => {
    const allFiles = [
      ...findSourceFiles(path.resolve(process.cwd(), 'src/features')),
      ...findSourceFiles(path.resolve(process.cwd(), 'src/components')),
      ...findSourceFiles(path.resolve(process.cwd(), 'src/services')),
    ]
    expect(allFiles.length).toBeGreaterThan(150)

    const violations: Array<{ file: string; line: number; text: string }> = []

    for (const file of allFiles) {
      // Exclude Context definitions which handle offline demo fallbacks
      const normalizedPath = file.replace(/\\/g, '/')
      if (normalizedPath.endsWith('/context/SalesContext.jsx')) continue
      if (normalizedPath.endsWith('/context/DemoDataContext.tsx')) continue
      if (normalizedPath.endsWith('/context/DemoRoleContext.tsx')) continue
      if (normalizedPath.endsWith('/features/sales/data/mockData.js')) continue

      const content = fs.readFileSync(file, 'utf8')
      const lines = content.split('\n')

      lines.forEach((lineText, index) => {
        const trimmed = lineText.trim()
        if (
          (trimmed.startsWith('import ') || trimmed.includes('require(')) &&
          (trimmed.includes('mockData') || trimmed.includes('mock-data') || trimmed.includes('faker'))
        ) {
          violations.push({
            file: path.relative(process.cwd(), file),
            line: index + 1,
            text: trimmed,
          })
        }
      })
    }

    if (violations.length > 0) {
      console.error('Found prohibited mock data imports in production UI:', violations)
    }

    expect(violations).toEqual([])
  })

  it('strictly forbids mock data imports, SEED_ definitions, and fake datasets in Admin & Finance modules', () => {
    const adminFinanceFiles = [
      ...findSourceFiles(path.resolve(process.cwd(), 'src/features/admin')),
      ...findSourceFiles(path.resolve(process.cwd(), 'src/features/finance')),
    ]
    expect(adminFinanceFiles.length).toBeGreaterThan(25)

    const violations: Array<{ file: string; line: number; issue: string; text: string }> = []

    for (const file of adminFinanceFiles) {
      const content = fs.readFileSync(file, 'utf8')
      const lines = content.split('\n')

      lines.forEach((lineText, index) => {
        const trimmed = lineText.trim()

        // 1. No imports of mock data, seed files, or faker
        if (
          (trimmed.startsWith('import ') || trimmed.includes('require(')) &&
          (trimmed.includes('mock-data') || trimmed.includes('mockData') || trimmed.includes('faker') || trimmed.includes('Seed'))
        ) {
          violations.push({
            file: path.relative(process.cwd(), file),
            line: index + 1,
            issue: 'Prohibited mock/seed import in Admin/Finance',
            text: trimmed,
          })
        }

        // 2. No top-level SEED_ constant declarations standing in for backend tables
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
      console.error('Violations of live data rules in Admin/Finance:', violations)
    }

    expect(violations).toEqual([])
  })
})
