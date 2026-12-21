import assert from 'node:assert/strict';
import { test } from 'node:test';
import { addMissingRecords } from '../src/lib/autoSetup';
import { createLocalWorkspace } from '../src/lib/localWorkspace';

test('local records are added without replacing what the sheet has', () => {
  const sheet = createLocalWorkspace('no', 'Kari Nordmann');
  const local = createLocalWorkspace('no');
  const ski = {
    id: '12',
    owner_id: 'ath_primary',
    brand: 'Test',
    technique: 'Skate' as const,
    construction: 'Universal' as const,
    grind: '',
    structure: '',
    is_active: true,
    created_at: '2026-01-01',
  };
  sheet.skis = [{ ...ski, model: 'from sheet' }];
  local.skis = [{ ...ski, model: 'local' }, { ...ski, id: '14', model: '' }];

  const result = addMissingRecords(sheet, local);
  assert.deepEqual(result.skis.map((s) => [s.id, s.model]), [['12', 'from sheet'], ['14', '']]);
  assert.equal(result.athletes[0].name, 'Kari');
});
