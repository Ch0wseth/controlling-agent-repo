import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

export function validateAnswers(answers, expected) {
  const errors = [];
  const keys = ['id', 'status', 'shippingCents', 'internationalDays', 'sourceId'];
  if (!Array.isArray(answers)) return { accepted: false, errors: ['La reponse doit etre un tableau JSON.'] };
  if (answers.length !== expected.length) errors.push('Nombre de cas incorrect.');
  const ids = new Set();
  for (const answer of answers) {
    if (!answer || typeof answer !== 'object' || Array.isArray(answer)) {
      errors.push('Une reponse est invalide.');
      continue;
    }
    if (Object.keys(answer).length !== keys.length || keys.some((key) => !Object.hasOwn(answer, key))) {
      errors.push(`${answer.id}: schema incomplet ou champs supplementaires.`);
    }
    if (ids.has(answer.id)) errors.push(`${answer.id}: identifiant duplique.`);
    ids.add(answer.id);
    const oracle = expected.find((item) => item.id === answer.id);
    if (!oracle) { errors.push(`${answer.id}: cas inconnu.`); continue; }
    for (const key of keys) {
      if (answer[key] !== oracle[key]) errors.push(`${answer.id}.${key}: attendu ${JSON.stringify(oracle[key])}, recu ${JSON.stringify(answer[key])}.`);
    }
  }
  for (const item of expected) if (!ids.has(item.id)) errors.push(`${item.id}: cas manquant.`);
  return { accepted: errors.length === 0, checked: expected.length, errors };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const { values } = parseArgs({ options: { input: { type: 'string' } } });
    if (!values.input) throw new Error('Fournir --input chemin-vers-reponses.json');
    const expected = JSON.parse(await readFile(new URL('./animateur/expected.json', import.meta.url), 'utf8'));
    const answers = JSON.parse(await readFile(resolve(values.input), 'utf8'));
    const result = validateAnswers(answers, expected);
    console.log(JSON.stringify(result, null, 2));
    process.exitCode = result.accepted ? 0 : 1;
  } catch (error) {
    console.error(`HARNAIS EN ECHEC : ${error.message}`);
    process.exitCode = 2;
  }
}
