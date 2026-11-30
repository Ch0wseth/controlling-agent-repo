import assert from 'node:assert/strict';
import test from 'node:test';
import { readableTables } from '../scripts/prepare-video.mjs';

test('given a model table when preparing video then all cells remain readable without paraphrase', () => {
  const markdown = '| Affirmation | Verdict |\n|---|---|\n| Express v2 | contredite |\n| Délai international | non documenté |';

  const rendered = readableTables(markdown);

  assert.equal(rendered, 'Affirmation : Express v2\nVerdict : contredite\n\nAffirmation : Délai international\nVerdict : non documenté\n');
});

test('given ordinary text with pipes when preparing video then it remains unchanged', () => {
  const text = 'Commande : gauche | droite\n| ceci reste du texte |';

  assert.equal(readableTables(text), text);
});
