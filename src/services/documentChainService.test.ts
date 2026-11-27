import { describe, it, expect } from 'vitest';
import {
  parseDocumentCode,
  formatCanonicalCode,
  buildCommercialChain,
  buildProcurementChain,
} from './documentChainService';

describe('documentChainService', () => {
  it('correctly parses canonical document codes', () => {
    const res1 = parseDocumentCode('SO-2026-00045');
    expect(res1).toEqual({
      prefix: 'SO',
      fiscalYear: '2026',
      sequence: 45,
    });

    const res2 = parseDocumentCode('INV-2026-00100');
    expect(res2).toEqual({
      prefix: 'INV',
      fiscalYear: '2026',
      sequence: 100,
    });

    expect(parseDocumentCode('INVALID')).toBeNull();
    expect(parseDocumentCode('')).toBeNull();
  });

  it('formats canonical codes with standard padding', () => {
    expect(formatCanonicalCode('sales_order', 1, '2026')).toBe('SO-2026-00001');
    expect(formatCanonicalCode('quotation', 42, '2026')).toBe('QT-2026-00042');
    expect(formatCanonicalCode('invoice', 113, '2026')).toBe('INV-2026-00113');
    expect(formatCanonicalCode('purchase_order', 5, '2026')).toBe('PO-2026-00005');
  });

  it('builds commercial chain with proper completion states', () => {
    const chain = buildCommercialChain({
      currentType: 'sales_order',
      leadCode: 'LED-2026-00010',
      quotationCode: 'QT-2026-00010',
      orderCode: 'SO-2026-00010',
      amountMap: { sales_order: 150000 },
    });

    expect(chain.length).toBe(6);
    expect(chain[0].type).toBe('lead');
    expect(chain[0].isCompleted).toBe(true);

    expect(chain[1].type).toBe('quotation');
    expect(chain[1].isCompleted).toBe(true);

    expect(chain[2].type).toBe('sales_order');
    expect(chain[2].isCurrent).toBe(true);
    expect(chain[2].amount).toBe(150000);

    expect(chain[3].type).toBe('dispatch');
    expect(chain[3].code).toBeUndefined();
    expect(chain[3].isCompleted).toBe(false);
  });

  it('builds procurement chain with discrepancy and RTV stages', () => {
    const chain = buildProcurementChain({
      currentType: 'grn',
      poCode: 'PO-2026-00008',
      grnCode: 'GRN-2026-00008',
      discrepancyCode: 'DISC-2026-00001',
    });

    expect(chain.length).toBe(4);
    expect(chain[0].type).toBe('purchase_order');
    expect(chain[0].isCompleted).toBe(true);

    expect(chain[1].type).toBe('grn');
    expect(chain[1].isCurrent).toBe(true);

    expect(chain[2].type).toBe('discrepancy');
    expect(chain[2].code).toBe('DISC-2026-00001');
  });
});
