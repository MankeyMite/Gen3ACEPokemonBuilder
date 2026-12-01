import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
const mainSource = await readFile(new URL('./main.js', import.meta.url), 'utf8');
const clientSource = await readFile(new URL('./lib/pkhexValidator.js', import.meta.url), 'utf8');
const workerSource = await readFile(new URL('./workers/pkhex-validator-worker.js', import.meta.url), 'utf8');
const bridgeSource = await readFile(new URL('../pkhex-validator/ValidatorBridge.cs', import.meta.url), 'utf8');

assert.match(html, /id="builderCodeFooterActions"[^>]*>[\s\S]*?id="pkhexVerificationStatus"[\s\S]*?id="generateBtn"/);
assert.match(html, /id="pkhexReportOverlay"[\s\S]*?id="pkhexVerboseReport"/);
assert.match(mainSource, /beginPkhexVerification\(new Uint8Array\(result\.bytes\), pkhexLegalityEnvironment\)/);
assert.match(mainSource, /beginPkhexVerification\(new Uint8Array\(currentImportedBytes\), pkhexLegalityEnvironment\)/);
const onGenerateSource = mainSource.slice(
  mainSource.indexOf('function onGenerate(){'),
  mainSource.indexOf('function enterImportedModeSilently()'),
);
assert(onGenerateSource.indexOf('const pristineOutput = tryBuildPristineImportedOutputs') < onGenerateSource.indexOf('_updateContestSheenAuto?.({ markImportedDirty: true })'), 'pristine imported output must be checked before auto-Sheen can dirty it');
assert.match(mainSource, /const requestToken = \+\+pkhexGenerationToken/);
assert.match(mainSource, /if \(requestToken !== pkhexGenerationToken\) return/);
assert.match(mainSource, /function clearPkhexVerification\(\) \{\s*pkhexGenerationToken \+= 1;\s*latestPkhexAttempt = null;\s*latestPkhexResult = null;/);
assert.match(mainSource, /function getPkhexVerboseLineSeverity\(line\)[\s\S]*?invalid[\s\S]*?fishy[\s\S]*?valid/);
assert.match(mainSource, /function renderPkhexVerboseReport\(result\)[\s\S]*?element\.replaceChildren\(\)[\s\S]*?line\.textContent = part/);
assert.match(mainSource, /renderPkhexVerboseReport\(latestPkhexResult\)/);
assert.match(await readFile(new URL('./styles.css', import.meta.url), 'utf8'), /\.pkhex-verbose-line-valid[\s\S]*?\.pkhex-verbose-line-invalid[\s\S]*?\.pkhex-verbose-line-fishy/);
assert.match(clientSource, /const exactCopy = sourceBytes\.slice\(\)/);
assert.doesNotMatch(clientSource, /convertEk3RawToPk3Canonical\(/);
assert.match(workerSource, /fifo = fifo\.then\(\(\) => processMessage\(event\.data\)\)/);
assert.match(workerSource, /bridge\.Validate\(bytesToBase64\(exactBytes\), message\.environment\)/);
assert.match(bridgeSource, /var pk = new PK3\(exactCopy\.AsMemory\(\)\)/);
assert.match(bridgeSource, /analysis\.Valid && checksumValid/);
assert.match(bridgeSource, /ParseSettings\.AllowEraCartGBA = cartridge/);
assert.match(bridgeSource, /ParseSettings\.AllowEraSwitchGBA = !cartridge/);

console.log('PKHeX UI integration source tests passed');
