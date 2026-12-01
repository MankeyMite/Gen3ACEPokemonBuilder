import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
const mainSource = await readFile(new URL('./main.js', import.meta.url), 'utf8');

assert.doesNotMatch(html, /id="generatedCodeStaleWarning"/);
assert.match(mainSource, /function invalidateGeneratedOutputs\(\) \{\s*if \(hasGeneratedCode\) clearGeneratedOutputs\(\);/);
assert.match(mainSource, /function clearGeneratedOutputs\(\) \{\s*hasGeneratedCode = false;\s*clearPkhexVerification\(\);\s*resetManualSwitchBoxConversion\(\);/);
assert.match(mainSource, /target\.matches\('\.autocomplete-input'\)/);
assert.match(mainSource, /target\.closest\('#basicsCard, #builderDetailsCard, #builderPhoneDetailsContent'\)/);
assert.match(mainSource, /document\.addEventListener\('input', clearOutputFromBuilderField\)/);
assert.match(mainSource, /document\.addEventListener\('change', clearOutputFromBuilderField\)/);
assert.match(html, /for="markCircle"[\s\S]*?for="markTriangle"[\s\S]*?for="markSquare"[\s\S]*?for="markHeart"/);
assert.match(html, /<div class="markings-control">[\s\S]*?for="markCircle"[\s\S]*?for="markHeart"/);
assert.match(mainSource, /document\.querySelectorAll\('\.marking-checkbox'\)[\s\S]*?addEventListener\('change', syncMarkingSymbols\)/);
assert.doesNotMatch(mainSource, /document\.querySelectorAll\('\.marking-symbol'\)[\s\S]*?symbol\.addEventListener\('click'/);
assert.doesNotMatch(mainSource, /target\.closest\('#statsCard'\)/);
assert.match(mainSource, /hideBase64CharacterInspector\(\);\s*hasGeneratedCode = true;\s*beginPkhexVerification\(new Uint8Array\(result\.bytes\), pkhexLegalityEnvironment\);\s*return b64Result;/);

console.log('generated output reset tests passed');
