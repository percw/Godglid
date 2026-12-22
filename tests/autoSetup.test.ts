import assert from 'node:assert/strict';
import { test } from 'node:test';
import { addMissingRecords } from '../src/lib/autoSetup';
import { createLocalWorkspace } from '../src/lib/localWorkspace';
import { claimLocalWorkspace, describeMe } from '../src/lib/people';

test('local records are added without replacing what the sheet has', () => {
  const me = describeMe('user-kari', 'Kari Nordmann', 'Meg');
  const sheet = claimLocalWorkspace(createLocalWorkspace('no'), me);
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
  sheet.skis = [{ ...ski, owner_id: me.athlete.id, model: 'from sheet' }];
  local.skis = [{ ...ski, model: 'local' }, { ...ski, id: '14', model: '' }];

  const result = addMissingRecords(sheet, local, me);
  assert.deepEqual(result.skis.map((s) => [s.id, s.model]), [['12', 'from sheet'], ['14', '']]);
  assert.deepEqual(result.athletes.map((a) => a.name), ['Kari Nordmann']);
  assert.equal(result.skis[1].owner_id, me.athlete.id);
});
