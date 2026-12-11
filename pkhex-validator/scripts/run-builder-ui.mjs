import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import fixtures from '../wwwroot/fixtures.generated.js';

const chromeCandidates = [
  process.env.CHROME_BIN,
  process.env.GOOGLE_CHROME_BIN,
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
  '/usr/bin/google-chrome',
  '/usr/bin/google-chrome-stable',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
].filter(Boolean);
const chromePath = chromeCandidates.find(candidate => fs.existsSync(candidate));
if (!chromePath) throw new Error('Chrome or Edge was not found.');

const targetUrl = process.argv[2] || 'http://127.0.0.1:8012/';
const debugPort = 9378;
const profileDirectory = fs.mkdtempSync(path.join(os.tmpdir(), 'pkhex-builder-ui-'));
const chrome = spawn(chromePath, [
  '--headless=new',
  '--disable-gpu',
  '--disable-background-networking',
  '--disable-component-update',
  '--disable-default-apps',
  '--disable-extensions',
  '--disable-sync',
  '--metrics-recording-only',
  '--no-first-run',
  `--remote-debugging-port=${debugPort}`,
  `--user-data-dir=${profileDirectory}`,
  targetUrl,
], { stdio: ['ignore', 'ignore', 'pipe'] });
let chromeDiagnostics = '';
chrome.stderr.on('data', chunk => {
  chromeDiagnostics += chunk.toString();
});

let browserSocket;
const delay = milliseconds => new Promise(resolve => setTimeout(resolve, milliseconds));

async function getJson(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${response.status} ${response.statusText}: ${url}`);
  return response.json();
}

async function waitForTarget() {
  const deadline = Date.now() + 30_000;
  while (Date.now() < deadline) {
    try {
      const targets = await getJson(`http://127.0.0.1:${debugPort}/json/list`);
      const page = targets.find(target => target.type === 'page' && target.url.startsWith(targetUrl));
      if (page) return page;
    } catch {}
    await delay(100);
  }
  throw new Error('Timed out waiting for the headless browser target.');
}

async function connectDebugger(socketUrl) {
  const socket = new WebSocket(socketUrl);
  await new Promise((resolve, reject) => {
    socket.addEventListener('open', resolve, { once: true });
    socket.addEventListener('error', reject, { once: true });
  });

  let sequence = 0;
  const pending = new Map();
  socket.addEventListener('message', event => {
    const message = JSON.parse(event.data);
    if (!message.id) return;
    const waiter = pending.get(message.id);
    if (!waiter) return;
    pending.delete(message.id);
    if (message.error) waiter.reject(new Error(message.error.message));
    else waiter.resolve(message.result);
  });
  socket.addEventListener('close', () => {
    for (const waiter of pending.values()) {
      waiter.reject(new Error(`Browser debugger disconnected. ${chromeDiagnostics}`));
    }
    pending.clear();
  });

  return {
    socket,
    send(method, params = {}) {
      const id = ++sequence;
      const response = new Promise((resolve, reject) => pending.set(id, { resolve, reject }));
      socket.send(JSON.stringify({ id, method, params }));
      return response;
    },
  };
}

async function evaluate(client, expression) {
  const response = await client.send('Runtime.evaluate', {
    expression,
    returnByValue: true,
    awaitPromise: true,
  });
  if (response.exceptionDetails) {
    throw new Error(response.exceptionDetails.exception?.description || response.exceptionDetails.text);
  }
  return response.result.value;
}

async function waitFor(client, expression, timeout = 120_000) {
  const deadline = Date.now() + timeout;
  while (Date.now() < deadline) {
    const value = await evaluate(client, expression);
    if (value) return value;
    await delay(100);
  }
  throw new Error(`Timed out waiting for: ${expression}`);
}

// These helpers also run inside the page via Runtime.evaluate.
function phoneStepMatches(number, label) {
  const count = document.getElementById('builderPhoneStepCount');
  const picker = document.getElementById('builderPhoneStepSelect');
  return count.getClientRects().length > 0 && count.textContent === 'Step ' + number + ' of 6' &&
    picker.getClientRects().length > 0 && picker.selectedOptions[0]?.textContent === label &&
    !document.querySelector('.builder-tabs').getClientRects().length;
}

function choosePhoneStep(label) {
  const picker = document.getElementById('builderPhoneStepSelect');
  const option = [...picker.options].find(option => option.textContent === label);
  if (!picker.getClientRects().length || picker.disabled || !option || option.disabled) {
    throw new Error('Phone step unavailable: ' + label);
  }
  picker.value = option.value;
  picker.dispatchEvent(new Event('change', { bubbles: true }));
}

try {
  const target = await waitForTarget();
  const client = await connectDebugger(target.webSocketDebuggerUrl);
  browserSocket = client.socket;
  await client.send('Runtime.enable');
  const desktopMetrics = { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false };
  const phoneMetrics = { width: 390, height: 844, deviceScaleFactor: 1, mobile: true };

  await client.send('Network.enable');
  await client.send('Network.setBlockedURLs', { urls: ['*/src/earlyStartup.js', '*/src/main.js'] });
  for (const [mode, metrics] of [['desktop', desktopMetrics], ['mobile', phoneMetrics]]) {
    await client.send('Emulation.setDeviceMetricsOverride', metrics);
    const startupUrl = new URL(targetUrl);
    startupUrl.searchParams.set('startupProbe', mode);
    await client.send('Page.navigate', { url: startupUrl.href });
    await waitFor(client, `location.search.includes('startupProbe=${mode}') && document.readyState === 'complete'`, 15_000);
    const initialLayout = await evaluate(client, `(() => {
      const search = document.querySelector('#builderEncounterPanel #species-input');
      return {
        modeMatches: document.body.classList.contains('builder-${mode}'),
        searchVisible: search?.offsetHeight > 0 && search.disabled,
        tabsVisible: document.querySelector('#builderTabEncounter').offsetHeight > 0,
        continueVisible: document.querySelector('#builderNextStep').offsetHeight > 0,
        previewVisible: document.querySelector('#builderPreview .builder-preview-display').offsetHeight > 0,
        oldLayoutAbsent: !document.querySelector('select#species, .desktop-pokemon-preview, .mobile-pokemon-preview'),
        scriptsPending: !document.documentElement.classList.contains('builder-ready'),
      };
    })()`);
    if (!initialLayout.modeMatches || !initialLayout.searchVisible || initialLayout.tabsVisible !== (mode === 'desktop') ||
        initialLayout.continueVisible !== (mode === 'desktop') ||
        initialLayout.previewVisible !== (mode === 'desktop') || !initialLayout.oldLayoutAbsent || !initialLayout.scriptsPending) {
      throw new Error(`Unexpected ${mode} layout before scripts loaded: ${JSON.stringify(initialLayout)}`);
    }
  }
  await client.send('Network.setBlockedURLs', { urls: [] });
  await client.send('Emulation.setDeviceMetricsOverride', desktopMetrics);
  await client.send('Page.navigate', { url: targetUrl });
  await waitFor(client, "document.documentElement?.classList?.contains('builder-ready') === true");

  const desktopScanVisible = await evaluate(client, `(() => {
    document.getElementById('openImportBtn').click();
    const scan = document.querySelector('[data-import-tab="scan"]');
    scan.click();
    return scan.offsetHeight > 0 && document.getElementById('gameScanImportRoot').offsetHeight > 0;
  })()`);
  if (!desktopScanVisible) throw new Error('Scan from game should be available in the desktop import dialog.');
  await client.send('Emulation.setDeviceMetricsOverride', { ...phoneMetrics, width: 320, height: 600 });
  await waitFor(client, "document.body.classList.contains('builder-mobile') && document.querySelector('#species-input').offsetHeight > 0");
  const mobileImportFormats = await evaluate(client, `(() => {
    const tabs = [...document.querySelectorAll('#importOverlay [data-import-tab]')];
    const formats = tabs.filter(tab => tab.offsetHeight > 0).map(tab => tab.dataset.importTab).join(',');
    const smogonActive = document.querySelector('[data-import-tab-content="smogon"].active')?.offsetHeight > 0;
    document.getElementById('importModalClose').click();
    return formats === 'smogon,hex,base64,file' && smogonActive;
  })()`);
  if (!mobileImportFormats) throw new Error('Phone imports should offer the four non-scanning formats and replace an open scan.');
  const phoneEncounterLayout = await evaluate(client, `(() => {
    const bounds = selector => document.querySelector(selector).getBoundingClientRect();
    const menu = bounds('#encounterBrowserDisclosure > summary');
    const lookup = bounds('#species-input');
    const guide = bounds('#builderPhoneGuideDock .how-it-works-card');
    function measureToolbar() {
      const searchMode = bounds('#encounterBrowserDisclosure > summary');
      const searchInput = bounds('#species-input');
      const importButton = document.querySelector('#builderPhoneDiscoveryActions #openImportBtn');
      const importBounds = importButton.getBoundingClientRect();
      const legal = bounds('#builderPhoneDiscoveryActions #legalModeToggle');
      const gap = importBounds.left - searchMode.right;
      return {
        fits: gap >= 0 && importBounds.right < legal.left && legal.right <= searchInput.right + 1 &&
          Math.abs(importBounds.top - searchMode.top) < 1 && Math.abs(legal.top - searchMode.top) < 1 &&
          importButton.textContent === 'Import',
        gap,
      };
    }
    const toolbar = measureToolbar();
    const narrowToolbarStyle = document.createElement('style');
    narrowToolbarStyle.textContent = '.species-discovery-layout, .species-discovery-layout button { font-family: Verdana, "DejaVu Sans", monospace; }' +
      '.builder-mobile .builder-panels { scrollbar-gutter: stable; }' +
      '.builder-mobile .builder-panels::-webkit-scrollbar { width: 17px; }';
    document.head.append(narrowToolbarStyle);
    const toolbarWithScrollbar = measureToolbar();
    narrowToolbarStyle.remove();
    return {
      pickerAboveActions: lookup.bottom < menu.top,
      toolbar,
      toolbarWithScrollbar,
      guideBelowPicker: guide.top > lookup.bottom && guide.height > 0,
      setupOnly: !bounds('.builder-tabs').height && !bounds('#builderNextStep').height && !bounds('#builderEncounterDock').height,
      steps: document.querySelectorAll('#builderPhoneGuideDock ol > li').length,
      topGuideHidden: bounds('.builder-setup-bar').height === 0,
      phonePanelCanScroll: getComputedStyle(document.querySelector('.builder-panels')).overflowY === 'auto',
    };
  })()`);
  if (!phoneEncounterLayout.pickerAboveActions || !phoneEncounterLayout.toolbar.fits || !phoneEncounterLayout.toolbarWithScrollbar.fits ||
      !phoneEncounterLayout.guideBelowPicker || !phoneEncounterLayout.setupOnly ||
      phoneEncounterLayout.steps !== 4 || !phoneEncounterLayout.topGuideHidden || !phoneEncounterLayout.phonePanelCanScroll) {
    throw new Error(`Unexpected phone encounter layout: ${JSON.stringify(phoneEncounterLayout)}`);
  }
  const switchLookupMode = "document.querySelector('#encounterBrowserDisclosure > summary').click()";
  await evaluate(client, switchLookupMode);
  await waitFor(client, "document.body.classList.contains('encounter-browser-mode') && document.querySelector('#encounterBrowseCategory').offsetHeight > 0");
  await evaluate(client, switchLookupMode);
  await waitFor(client, "!document.body.classList.contains('encounter-browser-mode') && document.querySelector('#species-input').offsetHeight > 0");
  const guideHiddenOnSelection = await evaluate(client, `(() => {
    const selected = document.querySelector('#species').selectById(2);
    return selected && document.querySelector('#builderPhoneGuideDock').offsetHeight === 0 &&
      !document.querySelector('#pokemonOriginRow').hidden;
  })()`);
  if (!guideHiddenOnSelection) throw new Error('The phone guide did not hide when Ivysaur was selected.');
  const phoneEncounterTransition = await evaluate(client, `(() => {
    const get = id => document.getElementById(id);
    const visible = id => get(id).getClientRects().length > 0;
    const stepMatches = ${phoneStepMatches};
    const choose = (id, value) => {
      const select = get(id);
      select.value = value;
      select.dispatchEvent(new Event('change', { bubbles: true }));
    };
    const next = get('builderNextStep');
    const previous = get('builderPreviousStep');
    const picker = get('builderPhoneStepSelect');
    if (!get('species').selectById(244)) throw new Error('Could not select Entei on mobile.');
    choose('pokemonOrigin', 'cxd_shadow');
    const encounter = get('shadowEncounter').options[1].value;
    const waitsForExactEncounter = !visible('builderNextStep') && stepMatches(1, 'Encounter') && picker.disabled;
    choose('shadowEncounter', encounter);
    const canOpenDetails = visible('builderNextStep') && next.textContent === 'Continue to Encounter Details' && !visible('level');
    next.click();
    const opensDetails = !visible('builderSelectionDock') && stepMatches(1, 'Encounter') && !picker.disabled &&
      ['originGame', 'metLevel', 'metLocation-input', 'ball-input'].every(visible) &&
      !visible('nickname') && !visible('level') && !visible('expTotal') &&
      document.activeElement === picker;
    next.click();
    const opensBasicInfo = visible('builderTrainerPanel') && stepMatches(2, 'Basic Info') &&
      ['nickname', 'level', 'expTotal', 'otName', 'tid', 'sid', 'otGender', 'language'].every(visible) &&
      get('language').closest('#builderTrainerDock') && document.activeElement === picker;
    previous.click();
    const returnsToDetails = stepMatches(1, 'Encounter') && visible('metLevel') && !visible('level') &&
      previous.textContent === 'Change encounter';
    previous.click();
    const canChangeEncounter = visible('builderSelectionDock') && stepMatches(1, 'Encounter') && picker.disabled &&
      !visible('level') && get('shadowEncounter').value === encounter && document.activeElement === next;
    return { waitsForExactEncounter, canOpenDetails, opensDetails, opensBasicInfo: Boolean(opensBasicInfo), returnsToDetails, canChangeEncounter };
  })()`);
  if (!Object.values(phoneEncounterTransition).every(Boolean)) {
    throw new Error(`Unexpected phone encounter transition: ${JSON.stringify(phoneEncounterTransition)}`);
  }

  const mobilePidFinder = await evaluate(client, `(() => {
    const get = id => document.getElementById(id);
    const set = (id, value, event) => {
      const field = get(id);
      field.value = value;
      field.dispatchEvent(new Event(event, { bubbles: true }));
    };
    const next = get('builderNextStep');
    next.click();
    next.click();
    set('otName', 'WES', 'input');
    next.click();
    set('nature', '0', 'change');
    get('pidFinderBtn').click();

    const overlay = get('pidFinderOverlay');
    const content = get('pidFinderScroll').getBoundingClientRect();
    const visible = id => get(id).getClientRects().length > 0;
    const fullyInView = element => {
      const bounds = element.getBoundingClientRect();
      return bounds.height > 0 && bounds.top >= content.top && bounds.bottom <= content.bottom;
    };
    return {
      compactProgress: (${phoneStepMatches})(3, 'PID & Stats'),
      filtersInView: fullyInView(get('pfWantShiny').closest('label')) &&
        fullyInView(get('pfMinAtk')) && fullyInView(get('pfMaxAtk')) && visible('pfSearch'),
      simpleControls: ['pidFinderSummary', 'pfTid', 'pfSid', 'pfPid', 'pfNature', 'pfConfirm', 'pfCancel', 'pfStop']
        .every(id => !visible(id)) && !overlay.querySelector('[data-page-next], [data-page-back]'),
    };
  })()`);
  if (!Object.values(mobilePidFinder).every(Boolean)) {
    throw new Error(`Unexpected phone PID finder controls: ${JSON.stringify(mobilePidFinder)}`);
  }
  const searchPhoneEntei = () => evaluate(client, `(() => {
    const attack = document.getElementById('pfMinAtk');
    attack.value = '31';
    attack.dispatchEvent(new Event('input', { bubbles: true }));
    document.getElementById('pfSearch').click();
  })()`);
  const phoneSearchDone = "!document.getElementById('pfSearch').disabled && Boolean(document.getElementById('pfResultCount').textContent)";
  await searchPhoneEntei();
  await waitFor(client, phoneSearchDone, 30_000);
  const clearedPhoneResults = await evaluate(client, `(() => {
    const attack = document.getElementById('pfMinAtk');
    const hadResults = document.querySelector('#pfResults tr') !== null;
    attack.value = '30';
    attack.dispatchEvent(new Event('input', { bubbles: true }));
    return hadResults && !document.querySelector('#pfResults tr');
  })()`);
  if (!clearedPhoneResults) throw new Error('Editing a phone IV filter should clear results from the previous search.');
  await searchPhoneEntei();
  await waitFor(client, phoneSearchDone, 30_000);
  const phonePidApplied = await evaluate(client, `(() => {
    const rows = [...document.querySelectorAll('#pfResults tr')];
    if (!rows.length || !rows.every(row => row.cells[1].textContent === 'Hardy' && row.cells[3].textContent === '31')) return false;
    const first = rows[0];
    const scroller = first.closest('.pid-finder-results-scroll');
    const headers = [...first.closest('table').tHead.rows[0].cells];
    if (!headers.every((cell, index) => cell.hidden ||
        (cell.getClientRects().length && first.cells[index].getClientRects().length))) {
      throw new Error('The phone PID result table should show all applicable columns.');
    }
    const select = first.querySelector('.select-btn');
    const actionLeft = select.getBoundingClientRect().left;
    scroller.scrollLeft = scroller.scrollWidth;
    if (scroller.scrollLeft <= 0 || Math.abs(select.getBoundingClientRect().left - actionLeft) > 1) {
      throw new Error('The phone PID results should scroll horizontally with the Select button pinned.');
    }
    select.click();
    const heading = document.getElementById('builderStatsHeading');
    const viewport = heading.closest('.builder-panels');
    return !document.getElementById('pidFinderOverlay').classList.contains('open') &&
      document.activeElement === heading && viewport.scrollTop > 0 &&
      heading.getBoundingClientRect().bottom <= viewport.getBoundingClientRect().bottom &&
      document.getElementById('ivAtk').value === '31';
  })()`);
  if (!phonePidApplied) throw new Error('Selecting a phone PID result should apply it and reveal Stats.');
  await evaluate(client, `(${choosePhoneStep})('Encounter'); document.getElementById('builderPreviousStep').click()`);

  await client.send('Emulation.setDeviceMetricsOverride', { ...phoneMetrics, width: 320, height: 480 });
  const hatchedStatsNavigation = await evaluate(client, `(async () => {
    const get = id => document.getElementById(id);
    const set = (id, value, event) => {
      const field = get(id);
      field.value = value;
      field.dispatchEvent(new Event(event, { bubbles: true }));
    };
    const next = get('builderNextStep');
    const previous = get('builderPreviousStep');
    get('species').selectById(1);
    set('pokemonOrigin', 'hatched', 'change');
    next.click();
    next.click();
    set('otName', 'WES', 'input');
    next.click();
    set('nature', '0', 'change');
    const stats = get('builderStatsHeading');
    const viewport = stats.closest('.builder-panels');
    const offersStatsFirst = next.textContent === 'Continue to Stats';
    next.click();
    const showsStats = document.activeElement === stats && viewport.scrollTop > 0 &&
      stats.getBoundingClientRect().bottom <= viewport.getBoundingClientRect().bottom;
    const offersMovesNext = next.textContent === 'Continue to Moves';
    next.click();
    const opensMoves = !get('builderMovesPanel').hidden;
    previous.click();
    viewport.scrollTop = viewport.scrollHeight;
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const manualScrollOffersMoves = next.textContent === 'Continue to Moves';
    return { offersStatsFirst, showsStats, offersMovesNext, opensMoves, manualScrollOffersMoves };
  })()`);
  if (!Object.values(hatchedStatsNavigation).every(Boolean)) {
    throw new Error(`Unexpected phone hatched Stats navigation: ${JSON.stringify(hatchedStatsNavigation)}`);
  }
  const phoneRibbons = await evaluate(client, `(async () => {
    const chooseStep = ${choosePhoneStep};
    chooseStep('Extras');
    const showsExtras = (${phoneStepMatches})(5, 'Extras');
    const summary = document.querySelector('.ribbons-section > summary');
    summary.click();
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));

    const dialog = document.getElementById('builderPhoneDetails');
    const content = document.getElementById('builderPhoneDetailsContent');
    const ranks = [...content.querySelectorAll('.ribbon-contest-fields select')];
    const checkboxes = [...content.querySelectorAll('.ribbon-event-fields input[type="checkbox"]')];
    const positions = controls => controls.map(control => control.getBoundingClientRect());
    const rankPositions = positions(ranks);
    const eventPositions = positions(checkboxes);
    const singlePage = dialog.open && !document.getElementById('builderPhoneDetailsPages').offsetHeight &&
      !content.querySelector('[data-phone-offscreen]') && content.scrollWidth <= content.clientWidth;
    const ranksAcross = rankPositions.length === 5 && rankPositions.every((box, index) => box.width > 0 &&
      box.top === rankPositions[0].top && (index === 0 || box.left > rankPositions[index - 1].left));
    const eventColumns = eventPositions.length === 12 && eventPositions.slice(0, 6).every((left, index) => {
      const right = eventPositions[index + 6];
      return left.width > 0 && right.width > 0 && left.left === eventPositions[0].left &&
        right.left === eventPositions[6].left && right.left > left.left && right.top === left.top;
    });

    const cool = document.getElementById('ribbonCool');
    const effort = document.getElementById('ribbonEffort');
    const expectedEffort = !effort.checked;
    cool.value = '2';
    cool.dispatchEvent(new Event('change', { bubbles: true }));
    effort.labels[0].click();
    const closed = new Promise(resolve => dialog.addEventListener('close', resolve, { once: true }));
    dialog.querySelector('button[type="submit"]').click();
    await closed;
    const editsPersisted = cool.value === '2' && effort.checked === expectedEffort && cool.closest('.ribbons-section');
    chooseStep('Encounter');
    document.getElementById('builderPreviousStep').click();
    return { showsExtras, singlePage, ranksAcross, eventColumns, editsPersisted: Boolean(editsPersisted) };
  })()`);
  if (!Object.values(phoneRibbons).every(Boolean)) {
    throw new Error(`Unexpected phone ribbons layout or behavior: ${JSON.stringify(phoneRibbons)}`);
  }
  await client.send('Emulation.setDeviceMetricsOverride', { ...phoneMetrics, width: 320, height: 600 });

  await evaluate(client, switchLookupMode);
  await waitFor(client, "document.body.classList.contains('encounter-browser-mode')");
  await evaluate(client, switchLookupMode);
  await waitFor(client, "!document.body.classList.contains('encounter-browser-mode') && document.querySelector('#builderPhoneGuideDock').offsetHeight > 0");
  await client.send('Emulation.setDeviceMetricsOverride', desktopMetrics);
  await waitFor(client, "document.body.classList.contains('builder-desktop') && !!document.querySelector('#builderGuideDock .how-it-works-card')");

  const experienceDefaults = await evaluate(client, `(async () => {
    const { expForLevel, GROUP } = await import('./src/lib/exp.js');
    const { default: groups } = await import('./src/data/expGroups.gen3.js');
    const cases = [];
    const check = label => {
      const species = Number(document.querySelector('#species').value);
      const level = Number(document.querySelector('#level').value);
      const value = document.querySelector('#expTotal').value;
      const expected = expForLevel(groups[species] ?? GROUP.MEDIUM_FAST, level);
      if (value === '' || Number(value) !== expected) {
        throw new Error(label + ' did not populate EXP: ' + JSON.stringify({ species, level, value, expected }));
      }
      cases.push({ label, species, level, experience: Number(value) });
    };
    const mode = document.querySelector('#encounterMode');
    mode.value = 'hatched';
    mode.dispatchEvent(new Event('change', { bubbles: true }));
    document.querySelector('#species').selectById(30);
    check('Species selected');
    const origin = document.querySelector('#pokemonOrigin');
    origin.value = 'wild';
    origin.dispatchEvent(new Event('change', { bubbles: true }));
    check('Wild origin selected');
    return cases;
  })()`);

  const channelJirachiLanguages = await evaluate(client, `(() => {
    const change = (id, value) => {
      const field = document.getElementById(id);
      field.value = value;
      field.dispatchEvent(new Event('change', { bubbles: true }));
    };
    if (!document.querySelector('#species').selectById(409)) throw new Error('Could not select Jirachi.');
    change('pokemonOrigin', 'mystery');
    change('mysteryEvent', 'WISHMKR_BEST');
    change('mysteryEvent', 'CHANNEL_JIRACHI');

    const language = document.querySelector('#language');
    const enabled = Array.from(language.options).filter(option => !option.disabled);
    const languages = enabled.map(option => option.textContent);
    if (language.disabled || language.value !== '2' || languages.join(',') !== 'English,French,Italian,German,Spanish') {
      throw new Error('Unexpected CHANNEL Jirachi language options: ' + JSON.stringify(languages));
    }
    for (const option of enabled) {
      change('language', option.value);
      if (language.value !== option.value || document.querySelector('#otName').value !== 'CHANNEL') {
        throw new Error('Could not apply CHANNEL Jirachi language: ' + option.textContent);
      }
    }
    return languages;
  })()`);

  const trainerIdDice = await evaluate(client, `(async () => {
    const { generateTrainerId } = await import('./src/lib/gen3/trainerIdRandomizer.js');
    const { isValidGCTidSid } = await import('./src/data/shadowEncounters.gen3.js');
    const { getCXDEncountersForSpecies } = await import('./src/domain/encounterAvailability.js');
    const { CXD_SPECIAL_ENCOUNTERS } = await import('./src/data/cxdSpecialEncounters.gen3.js');
    const change = (id, value) => {
      const input = document.getElementById(id);
      if (input.type === 'checkbox') input.checked = Boolean(value);
      else input.value = String(value);
      input.dispatchEvent(new Event('change', { bubbles: true }));
    };
    const selectSpecies = id => {
      if (!document.querySelector('#species').selectById(id)) throw new Error('Could not select species ' + id);
    };
    const dice = document.querySelector('#randomizeTrainerIdsBtn');
    const roll = () => {
      const originalRandom = Math.random;
      try {
        Math.random = () => 0.314159;
        dice.click();
      } finally { Math.random = originalRandom; }
    };
    change('encounterMode', 'hatched');
    selectSpecies(25);
    await Promise.resolve();
    const games = [];
    for (const gameId of [1, 2, 3, 4, 5]) {
      change('originGame', gameId);
      await Promise.resolve();
      if (dice.hidden || dice.disabled || getComputedStyle(dice).display === 'none') {
        throw new Error('Trainer dice unavailable for GBA game ' + gameId);
      }
      const expected = generateTrainerId(gameId, { random: () => 0.314159 });
      document.querySelector('#pid').value = '0x' + (expected.tid ^ expected.sid).toString(16);
      roll();
      await Promise.resolve();
      if (Number(document.querySelector('#tid').value) !== expected.tid ||
          Number(document.querySelector('#sid').value) !== expected.sid ||
          !document.querySelector('#shiny').checked ||
          !document.querySelector('#shinyIndicator').classList.contains('active')) {
        throw new Error('Trainer dice did not apply both IDs and refresh shiny: ' + JSON.stringify({ gameId, expected,
          tid: document.querySelector('#tid').value, sid: document.querySelector('#sid').value,
          pid: document.querySelector('#pid').value, shiny: document.querySelector('#shiny').checked,
          indicator: document.querySelector('#shinyIndicator').className,
          mode: document.querySelector('#encounterMode').value, game: document.querySelector('#originGame').value }));
      }
      games.push(gameId);
    }
    change('encounterMode', 'mystery');
    await Promise.resolve();
    if (!dice.hidden || !dice.disabled) throw new Error('Mystery Gifts must hide trainer dice');
    const fixedBefore = [document.querySelector('#tid').value, document.querySelector('#sid').value];
    dice.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    if (JSON.stringify(fixedBefore) !== JSON.stringify([document.querySelector('#tid').value, document.querySelector('#sid').value])) {
      throw new Error('A synthetic click changed fixed trainer IDs');
    }
    const originalConfirm = window.confirm;
    try {
      window.confirm = () => true;
      change('manualOverride', true);
    } finally { window.confirm = originalConfirm; }
    if (!dice.hidden) throw new Error('Manual Override must not expose Mystery Gift trainer dice');
    document.querySelector('#manualOverride').checked = false;
    change('manualOverride', false);

    change('encounterMode', 'cxd_shadow');
    selectSpecies(185);
    const shadowSelect = document.querySelector('#shadowEncounter');
    const firstShadow = [...shadowSelect.options].find(option => option.value !== '');
    change('shadowEncounter', firstShadow.value);
    await Promise.resolve();
    if (dice.hidden) throw new Error('Editable GameCube encounter must show trainer dice');
    roll();
    if (!isValidGCTidSid(Number(document.querySelector('#tid').value), Number(document.querySelector('#sid').value))) {
      throw new Error('GameCube dice produced an unreachable pair');
    }

    selectSpecies(197);
    const starterIndex = getCXDEncountersForSpecies(197).findIndex(encounter => String(encounter.pidType).includes('STARTER'));
    change('shadowEncounter', starterIndex);
    await Promise.resolve();
    if (!dice.hidden) throw new Error('Correlated GameCube starters must hide trainer dice');

    const fixedGift = CXD_SPECIAL_ENCOUNTERS.find(encounter => encounter.id === 'colo_duking_plusle');
    selectSpecies(fixedGift.species);
    const fixedGiftIndex = getCXDEncountersForSpecies(fixedGift.species).findIndex(encounter => encounter.id === fixedGift.id);
    change('shadowEncounter', fixedGiftIndex);
    await Promise.resolve();
    if (!dice.hidden) throw new Error('Fixed-trainer gifts must hide trainer dice');
    return { games, shinyUpdated: true, mysteryHidden: true, gameCubeReachable: true, fixedTrainersHidden: true };
  })()`);

  const moveDiscoveryHints = await evaluate(client, `(async () => {
    const { revealDesktopBuilderField } = await import('./src/builderDesktop.js');
    const encounterMode = document.querySelector('#encounterMode');
    encounterMode.value = 'wild';
    encounterMode.dispatchEvent(new Event('change', { bubbles: true }));
    const species = document.querySelector('#species');
    if (!species.selectById(395)) throw new Error('Could not select Bagon.');
    const level = document.querySelector('#level');
    level.value = '23';
    level.dispatchEvent(new Event('input', { bubbles: true }));
    level.dispatchEvent(new Event('change', { bubbles: true }));

    const moveInput = document.querySelector('#move1-input');
    // This fixture checks move discovery before applying a wild PID result.
    revealDesktopBuilderField(moveInput);
    moveInput.focus();
    const dropdownOpen = moveInput.getAttribute('aria-expanded') === 'true';
    const dropdown = document.querySelector('#move1 .autocomplete-dropdown');
    const alternatives = [...dropdown.querySelectorAll('.autocomplete-item.disabled')].map(item => ({
      name: item.querySelector('.autocomplete-item-name')?.textContent,
      hint: item.querySelector('.autocomplete-item-hint')?.textContent,
    }));
    const heading = dropdown.querySelector('.autocomplete-group-label')?.textContent;
    const selectedBefore = document.querySelector('#move1').value;
    dropdown.querySelector('.autocomplete-item.disabled')?.dispatchEvent(
      new MouseEvent('mousedown', { bubbles: true, cancelable: true }),
    );
    document.querySelector('#builderTabEncounter').click();
    return {
      dropdownOpen,
      heading,
      alternatives,
      disabledSelectionBlocked: document.querySelector('#move1').value === selectedBefore,
    };
  })()`);
  if (!moveDiscoveryHints.dropdownOpen || moveDiscoveryHints.heading !== 'Available with a different encounter' ||
      !moveDiscoveryHints.alternatives.some(item => /^Level\s+\d+$/.test(String(item.hint || ''))) ||
      !moveDiscoveryHints.alternatives.some(item => item.hint === 'Egg move') ||
      !moveDiscoveryHints.disabledSelectionBlocked) {
    throw new Error(`Unexpected legal-mode move discovery hints: ${JSON.stringify(moveDiscoveryHints)}`);
  }

  await evaluate(client, `(() => {
    const get = id => document.getElementById(id);
    const change = (id, value) => {
      get(id).value = String(value);
      get(id).dispatchEvent(new Event('change', { bubbles: true }));
    };
    const selectSpecies = id => {
      if (!get('species').selectById(id)) throw new Error('Could not select species ' + id);
    };
    const checkMove = (slot, move, allowed) => {
      if (get('move' + slot).selectById(move) !== allowed) {
        throw new Error('Unexpected availability for move ' + move + ' in slot ' + slot);
      }
    };
    const clearMoves = () => {
      for (const slot of [1, 2, 3, 4]) change('move' + slot, '');
    };

    selectSpecies(303);
    change('pokemonOrigin', 'wild');
    change('level', 20);
    clearMoves();
    checkMove(1, 103, true);  // Screech
    checkMove(2, 210, true);  // Fury Cutter, also available by tutor
    checkMove(3, 14, false);  // Swords Dance
    change('level', 25);
    clearMoves();
    checkMove(1, 14, true);   // Swords Dance
    checkMove(2, 206, true);  // False Swipe at the same level
    change('level', 45);
    checkMove(3, 103, false); // Screech requires evolution at level 20
    checkMove(3, 232, false); // Metal Claw requires a wild Nincada to reach level 38
    clearMoves();
    checkMove(1, 163, true);  // Slash
    clearMoves();
    checkMove(1, 97, true);   // Agility
    checkMove(2, 232, true);  // Metal Claw at the same level
    clearMoves();
    checkMove(1, 226, true);  // Baton Pass
    checkMove(2, 129, false); // Swift is a Ninjask tutor move

    change('pokemonOrigin', 'hatched');
    change('level', 25);
    clearMoves();
    checkMove(1, 14, true);   // Swords Dance
    checkMove(2, 232, true);  // A hatched Nincada can inherit Metal Claw
    checkMove(3, 226, false); // Baton Pass still requires evolution at level 45
    checkMove(3, 109, false); // Shedinja learns Confuse Ray at level 31
    selectSpecies(186);      // Politoed
    clearMoves();
    checkMove(1, 8, true);   // Ice Punch taught before evolving Poliwhirl
  })()`);

  await evaluate(client, `(() => {
    const get = id => document.getElementById(id);
    const isGenderless = control => control.disabled &&
      control.options.length === 1 && control.value === 'genderless';
    for (const speciesId of [303, 318, 319, 348, 349]) {
      if (!get('species').selectById(speciesId)) throw new Error('Could not select species ' + speciesId);
      const origin = get('pokemonOrigin');
      origin.value = 'wild';
      origin.dispatchEvent(new Event('change', { bubbles: true }));
      if (!isGenderless(get('gender'))) throw new Error('Incorrect builder gender for species ' + speciesId);
      get('pidFinderBtn').click();
      if (!get('pidFinderOverlay').classList.contains('open') || !isGenderless(get('pfGender'))) {
        throw new Error('Incorrect PID finder gender for species ' + speciesId);
      }
      get('pidFinderClose').click();
    }
    if (!get('species').selectById(301) || get('gender').disabled || get('gender').options.length !== 2) {
      throw new Error('Nincada should have both gender options');
    }
  })()`);

  const legalHex = JSON.stringify(fixtures.knownLegal.hex);
  const wildEvolutionOrigins = [];
  for (const testCase of [
    { species: 65, source: 63, location: 124, otherLocations: [125, 141], name: 'Abra' },
    { species: 30, source: 29, location: 103, otherLocations: [136], name: 'Nidoran' },
  ]) {
    await evaluate(client, `(async () => {
      const testCase = ${JSON.stringify(testCase)};
      const { ENCOUNTER_SLOTS } = await import('./src/data/encounterSlots.gen3.js');
      const change = (id, value) => {
        const input = document.getElementById(id);
        input.value = String(value);
        input.dispatchEvent(new Event('change', { bubbles: true }));
      };
      change('encounterMode', 'wild');
      document.querySelector('#species').selectById(testCase.species);
      change('originGame', 4);
      await Promise.resolve();
      const location = document.querySelector('#metLocation');
      const expectedDefault = testCase.species === 30 ? 136 : 141;
      if (Number(location.value) !== expectedDefault) throw new Error('Wild location did not prefer the selected species or nearest ancestor');
      if (Number(document.querySelector('#metLevel').value) < (testCase.species === 30 ? 30 : 55)) {
        throw new Error('Default capture level did not match the preferred species');
      }
      const dropdownButton = location.querySelector('.autocomplete-toggle');
      const dropdown = location.querySelector('.autocomplete-dropdown');
      if (!dropdownButton || !dropdownButton.getAttribute('aria-label')) throw new Error('Met location dropdown button is missing');
      document.querySelector('#level').focus();
      dropdownButton.click();
      if (!dropdown.classList.contains('show') || dropdownButton.getAttribute('aria-expanded') !== 'true' ||
          Number(dropdown.querySelector('.autocomplete-item').dataset.id) !== expectedDefault) {
        throw new Error('Met location button did not open the prioritized list');
      }
      dropdownButton.click();
      if (dropdown.classList.contains('show') || dropdownButton.getAttribute('aria-expanded') !== 'false') {
        throw new Error('Met location button did not close the list');
      }
      for (const id of [...testCase.otherLocations, testCase.location]) {
        if (!location.selectById(id)) throw new Error('Missing lineage location ' + id + ' for species ' + testCase.species);
      }
      if (Number(location.value) !== testCase.location) throw new Error('Manual pre-evolution location was reset');
      change('metLevel', 1);
      document.querySelector('#metLevel').dispatchEvent(new Event('blur'));
      change('level', 1);
      if (Number(document.querySelector('#level').value) < 16) throw new Error('Evolved level floor was not applied');
      document.querySelector('#pidFinderBtn').click();
      if (!document.querySelector('#pidFinderSummary').textContent.includes(testCase.name)) {
        throw new Error('PID finder does not describe the selected pre-evolution source');
      }
      const sample = await new Promise((resolve, reject) => {
        const worker = new Worker('./src/lib/gen3/rng-worker.js');
        worker.onerror = reject;
        worker.onmessage = event => {
          if (event.data.type === 'done') { worker.terminate(); resolve(event.data.results[0]); }
        };
        worker.postMessage({ startSeed: 0, endSeed: 12000, nature: -1, ability: -1,
          genderThreshold: testCase.species === 30 ? 254 : 63, targetGender: 3,
          tid: Number(document.querySelector('#tid').value), sid: Number(document.querySelector('#sid').value),
          wantShiny: false, minIVs: [0,0,0,0,0,0], maxIVs: [31,31,31,31,31,31],
          methods: [true,true,true], maxResults: 1, gameId: 4,
          targetSpecies: [testCase.source], slotTables: ENCOUNTER_SLOTS[4][testCase.location] });
      });
      if (!sample) throw new Error('No wild ancestor fixture found');
      const shiny = document.querySelector('#pfWantShiny');
      shiny.checked = false;
      shiny.dispatchEvent(new Event('change', { bubbles: true }));
      for (const [suffix, key] of [['Hp','hp'],['Atk','atk'],['Def','def'],['SpA','spa'],['SpD','spd'],['Spe','spe']]) {
        change('pfMin' + suffix, sample.ivs[key]);
        change('pfMax' + suffix, sample.ivs[key]);
      }
      change('pfNature', -1);
      change('pfGender', 'any');
      change('pfAbility', -1);
      document.querySelector('#pfSearch').click();
      return true;
    })()`);
    await waitFor(client, "!document.querySelector('#pfSearch').disabled", 30_000);
    const applied = await evaluate(client, `(() => {
      const row = document.querySelector('#pfResults tr');
      if (!row) throw new Error('No ancestor PID results: ' + JSON.stringify({
        count: document.querySelector('#pfResultCount').textContent,
        pending: document.querySelector('#pfPendingStatus').textContent,
        species: document.querySelector('#species').value,
        location: document.querySelector('#metLocation').value,
        shiny: document.querySelector('#pfWantShiny').checked,
        nature: document.querySelector('#pfNature').value,
        gender: document.querySelector('#pfGender').value,
        ability: document.querySelector('#pfAbility').value,
        ivs: [...document.querySelectorAll('#pfSearchWorkspace input[type=number]')].map(input => [input.id,input.value]),
      }));
      const sourceShown = row.textContent.includes(${JSON.stringify(testCase.name)});
      row.querySelector('.select-btn').click();
      document.querySelector('#pfConfirm').click();
      const locationControl = document.querySelector('#metLocation');
      locationControl.querySelector('.autocomplete-toggle').click();
      if (locationControl.querySelector('.autocomplete-dropdown').classList.contains('show')) {
        throw new Error('Locked met location dropdown can still be opened');
      }
      return {
        species: Number(document.querySelector('#species').value),
        location: Number(document.querySelector('#metLocation').value),
        metLevel: Number(document.querySelector('#metLevel').value),
        level: Number(document.querySelector('#level').value),
        sourceShown,
        pidApplied: document.querySelector('#pid').value !== '' && document.querySelector('#metLevel').disabled,
      };
    })()`);
    if (!applied.sourceShown || !applied.pidApplied || applied.species !== testCase.species ||
        applied.location !== testCase.location || applied.metLevel >= 16 || applied.level < 16) {
      throw new Error(`Wild ancestor selection failed: ${JSON.stringify(applied)}`);
    }
    wildEvolutionOrigins.push(applied);
  }

  await evaluate(client, `(() => {
    document.querySelector('#importHexInput').value = ${legalHex};
    document.querySelector('#importHexBtn').click();
    return true;
  })()`);

  const immediate = await evaluate(client, `(() => {
    document.querySelector('#generateBtn').click();
    return {
      codeVisible: document.querySelector('#base64Output').value.length > 0,
      exactHexVisible: document.querySelector('#hexOutput').value.replace(/[^0-9a-f]/gi, '').toUpperCase() === ${legalHex},
      state: document.querySelector('#pkhexVerificationStatus').dataset.state,
      text: document.querySelector('#pkhexVerificationText').textContent,
    };
  })()`);
  if (!immediate.codeVisible || !immediate.exactHexVisible || immediate.state !== 'checking') {
    throw new Error(`Generate did not expose code before async checking: ${JSON.stringify(immediate)}`);
  }

  await waitFor(client, "document.querySelector('#pkhexVerificationStatus').dataset.state === 'verified'");
  const gbaReport = await evaluate(client, `(() => {
    document.querySelector('#pkhexReportBtn').click();
    return {
      open: document.querySelector('#pkhexReportOverlay').classList.contains('open'),
      result: document.querySelector('#pkhexReportResult').textContent,
      environment: document.querySelector('#pkhexReportEnvironment').textContent,
      version: document.querySelector('#pkhexReportVersion').textContent,
      checksum: document.querySelector('#pkhexReportChecksum').textContent,
      verboseLength: document.querySelector('#pkhexVerboseReport').textContent.length,
      validLineCount: document.querySelectorAll('#pkhexVerboseReport .pkhex-verbose-line-valid').length,
    };
  })()`);
  if (!gbaReport.open || gbaReport.result !== 'Verified' || !gbaReport.environment.includes('gba-cartridge') ||
      gbaReport.version !== '26.8.26' || gbaReport.checksum !== 'Valid' || gbaReport.verboseLength < 10 ||
      gbaReport.validLineCount === 0) {
    throw new Error(`Unexpected GBA report: ${JSON.stringify(gbaReport)}`);
  }
  await evaluate(client, "document.querySelector('#pkhexReportClose').click()");

  const illegalHex = JSON.stringify(fixtures.intentionallyIllegal.hex);
  await evaluate(client, `(() => {
    document.querySelector('#importHexInput').value = ${illegalHex};
    document.querySelector('#importHexBtn').click();
    document.querySelector('#generateBtn').click();
    return true;
  })()`);
  await waitFor(client, "document.querySelector('#pkhexVerificationStatus').dataset.state === 'failed'");
  const illegalReport = await evaluate(client, `(() => {
    document.querySelector('#pkhexReportBtn').click();
    return {
      result: document.querySelector('#pkhexReportResult').textContent,
      checksum: document.querySelector('#pkhexReportChecksum').textContent,
      verbose: document.querySelector('#pkhexVerboseReport').textContent,
      invalidLineCount: document.querySelectorAll('#pkhexVerboseReport .pkhex-verbose-line-invalid').length,
    };
  })()`);
  if (illegalReport.result !== 'Failed' || illegalReport.checksum !== 'Valid' || !illegalReport.verbose.includes('Invalid') ||
      illegalReport.invalidLineCount === 0) {
    throw new Error(`Unexpected illegal-Pokémon report: ${JSON.stringify(illegalReport)}`);
  }
  await evaluate(client, "document.querySelector('#pkhexReportClose').click()");

  const checksumHex = JSON.stringify(fixtures.checksumInvalid.hex);
  await evaluate(client, `(() => {
    document.querySelector('#importHexInput').value = ${checksumHex};
    document.querySelector('#importHexBtn').click();
    document.querySelector('#generateBtn').click();
    return true;
  })()`);
  await waitFor(client, "document.querySelector('#pkhexVerificationStatus').dataset.state === 'failed'");
  const checksumReport = await evaluate(client, `(() => {
    document.querySelector('#pkhexReportBtn').click();
    return {
      result: document.querySelector('#pkhexReportResult').textContent,
      checksum: document.querySelector('#pkhexReportChecksum').textContent,
    };
  })()`);
  if (checksumReport.result !== 'Failed' || checksumReport.checksum !== 'Invalid') {
    throw new Error(`Unexpected checksum report: ${JSON.stringify(checksumReport)}`);
  }
  await evaluate(client, "document.querySelector('#pkhexReportClose').click()");

  await evaluate(client, `(() => {
    document.querySelector('#importHexInput').value = ${legalHex};
    document.querySelector('#importHexBtn').click();
    document.querySelector('#builderTabCodes').click();
    document.querySelector('#codeTargetSwitch').click();
    return true;
  })()`);
  const switchImmediate = await evaluate(client, `(() => {
    document.querySelector('#generateBtn').click();
    return document.querySelector('#pkhexVerificationStatus').dataset.state;
  })()`);
  if (switchImmediate !== 'checking') throw new Error(`Switch verification did not start: ${switchImmediate}`);
  await waitFor(client, "document.querySelector('#pkhexVerificationStatus').dataset.state === 'verified'");
  const switchEnvironment = await evaluate(client, `(() => {
    document.querySelector('#pkhexReportBtn').click();
    return document.querySelector('#pkhexReportEnvironment').textContent;
  })()`);
  if (!switchEnvironment.includes('switch-frlg')) {
    throw new Error(`Unexpected Switch environment: ${switchEnvironment}`);
  }
  await evaluate(client, "document.querySelector('#pkhexReportClose').click()");

  const desktopLayout = await evaluate(client, `(() => {
    const generate = document.querySelector('#generateBtn').getBoundingClientRect();
    const status = document.querySelector('#pkhexVerificationStatus').getBoundingClientRect();
    const back = document.querySelector('#builderPreviousStep');
    const footer = back.parentElement.getBoundingClientRect();
    const help = document.querySelector('#codeHelpMetangLink').getBoundingClientRect();
    const target = document.querySelector('.code-target-tabs').getBoundingClientRect();
    back.click();
    const backsToExtras = !document.querySelector('#builderExtrasPanel').hidden;
    document.querySelector('#builderNextStep').click();
    const code = document.querySelector('#base64CodeDisplay');
    const converter = document.querySelector('#switchBoxConverter');
    document.querySelector('#codeTargetConsole').click();
    const consoleBounds = code.getBoundingClientRect();
    const converterHiddenForConsole = !converter.getClientRects().length;
    document.querySelector('#codeTargetSwitch').click();
    const switchBounds = code.getBoundingClientRect();
    const rows = [...code.querySelectorAll('.base64-box-row')];
    const lastExport = document.querySelector('#exportPk3Btn');
    return {
      visible: generate.width > 0 && status.width > 0,
      inline: status.right <= generate.left && Math.abs(status.top - generate.top) < 12,
      footerAligned: Math.abs(generate.right - footer.right) < 1 && Math.abs(back.getBoundingClientRect().top - generate.top) < 1,
      helpAtTopRight: help.width > 0 && help.left >= target.right && Math.abs(help.top - target.top) < 20,
      backsToExtras,
      returnsToCode: !document.querySelector('#builderCodesPanel').hidden && Boolean(document.querySelector('#base64Output').value),
      scrollHintHidden: !document.querySelector('#builderScrollHint').getClientRects().length,
      converterHiddenForConsole,
      converterBelowActions: converter.offsetHeight > 0 &&
        converter.getBoundingClientRect().top >= lastExport.getBoundingClientRect().bottom,
      codePositionStable: switchBounds.top === consoleBounds.top && switchBounds.left === consoleBounds.left &&
        switchBounds.width === consoleBounds.width,
      allBoxRowsVisible: rows.length === 14 && rows.every(row =>
        row.getBoundingClientRect().bottom <= Math.min(switchBounds.bottom, innerHeight)),
    };
  })()`);
  if (!Object.values(desktopLayout).every(Boolean)) {
    throw new Error(`Unexpected desktop verification layout: ${JSON.stringify(desktopLayout)}`);
  }

  const mobileLayouts = [];
  for (const [width, height] of [[320, 600], [360, 655], [360, 700], [390, 844], [430, 900]]) {
    await client.send('Emulation.setDeviceMetricsOverride', { ...phoneMetrics, width, height });
    await waitFor(client, "document.body.classList.contains('builder-mobile') && document.querySelector('#generateBtn').offsetHeight >= 44");
    const layout = await evaluate(client, `(async () => {
      const panel = document.querySelector('#builderCodesPanel');
      const viewport = panel.parentElement;
      const settleLayout = () => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      const visible = selector => Boolean(document.querySelector(selector)?.getClientRects().length);
      const inViewport = element => {
        const bounds = element.getBoundingClientRect();
        const region = viewport.getBoundingClientRect();
        return bounds.height > 0 && bounds.top >= region.top - 1 && bounds.bottom <= region.bottom + 1;
      };
      panel.querySelector('[data-tab="base64"]').click();
      if (${width === 360}) document.querySelector('#generateBtn').click();
      await settleLayout();
      const boxRows = [...panel.querySelectorAll('.base64-box-row')];
      const allBoxRowsInView = boxRows.every(inViewport);
      const boxListOverflow = Math.round(boxRows.at(-1).getBoundingClientRect().bottom - viewport.getBoundingClientRect().bottom);
      const noHorizontalOverflow = viewport.scrollWidth <= viewport.clientWidth &&
        document.documentElement.scrollWidth <= document.documentElement.clientWidth;
      const controlsVisible = ['#generateBtn', '#copyBase64Btn', '#copyHexBtn', '#exportPk3Btn', '#codeTargetSwitch']
        .every(visible);
      viewport.scrollTop = viewport.scrollHeight;
      await settleLayout();
      const exportReachable = inViewport(document.querySelector('#exportPk3Btn'));
      const converter = document.querySelector('#switchBoxConverter');
      const converterReachable = inViewport(converter) &&
        converter.getBoundingClientRect().top >= document.querySelector('#exportPk3Btn').getBoundingClientRect().bottom;
      const scrollHintHiddenAtBottom = !visible('#builderScrollHint');
      viewport.scrollTop = 0;
      await settleLayout();
      const scrollHintMatchesOverflow = visible('#builderScrollHint') === (viewport.scrollHeight > viewport.clientHeight + 1);
      panel.querySelector('[data-tab="hex"]').click();
      const hexDisplay = document.querySelector('#builderPhoneHexDisplay');
      const hexVisible = hexDisplay.textContent.length > 100 && inViewport(hexDisplay.firstElementChild) &&
        !visible('#base64CodeDisplay') && !visible('#switchBoxConverter');
      const stepNavigationVisible = (${phoneStepMatches})(6, 'Codes') && document.querySelector('#builderNextStep').hidden;
      const footer = document.querySelector('.builder-step-footer').getBoundingClientRect();
      const generate = document.querySelector('#generateBtn').getBoundingClientRect();
      const back = document.querySelector('#builderPreviousStep').getBoundingClientRect();
      const status = document.querySelector('#pkhexVerificationStatus').getBoundingClientRect();
      panel.querySelector('[data-tab="base64"]').click();
      return {
        boxRows: boxRows.length,
        allBoxRowsInView,
        boxListOverflow,
        noHorizontalOverflow,
        controlsVisible,
        exportReachable,
        converterReachable,
        scrollHintHiddenAtBottom,
        scrollHintMatchesOverflow,
        hexVisible,
        stepNavigationVisible,
        footerControlsAligned: visible('#builderCodeFooterActions #pkhexVerificationStatus') &&
          generate.right <= footer.right && status.bottom <= generate.top && Math.abs(back.top - generate.top) < 1 &&
          back.right <= generate.left && Math.round(generate.height) >= 44,
        paginated: Boolean(panel.querySelector('[data-phone-page-item], [data-phone-offscreen]')),
      };
    })()`);
    if (layout.boxRows < 12 || (height >= 700 && !layout.allBoxRowsInView) || !layout.noHorizontalOverflow ||
        !layout.controlsVisible || !layout.exportReachable || !layout.converterReachable || !layout.scrollHintHiddenAtBottom ||
        !layout.scrollHintMatchesOverflow || !layout.hexVisible || !layout.stepNavigationVisible ||
        !layout.footerControlsAligned || layout.paginated) {
      throw new Error(`Unexpected mobile Codes layout at ${width} × ${height}: ${JSON.stringify(layout)}`);
    }
    mobileLayouts.push({ width, height, ...layout });
  }

  await client.send('Emulation.setDeviceMetricsOverride', { ...phoneMetrics, width: 320, height: 600 });
  const phoneStepNavigation = await evaluate(client, `(() => {
    const chooseStep = ${choosePhoneStep};
    const stepMatches = ${phoneStepMatches};
    chooseStep('PID & Stats');
    const pidPanel = document.querySelector('#builderPidPanel');
    const viewport = pidPanel.parentElement;
    const fullStatsPanel = stepMatches(3, 'PID & Stats') && !pidPanel.hidden && viewport.scrollHeight > viewport.clientHeight &&
      document.querySelector('#statGraph').offsetHeight > 0 && !pidPanel.querySelector('[data-phone-offscreen]');
    document.querySelector('#builderNextStep').click();
    const advancedToMoves = stepMatches(4, 'Moves') && !document.querySelector('#builderMovesPanel').hidden;
    chooseStep('Codes');
    return fullStatsPanel && advancedToMoves && stepMatches(6, 'Codes') && viewport.scrollTop === 0;
  })()`);
  if (!phoneStepNavigation) throw new Error('Phone steps must scroll, and the picker and Continue must switch steps.');

  await client.send('Emulation.setDeviceMetricsOverride', desktopMetrics);
  await waitFor(client, "document.body.classList.contains('builder-desktop')");

  const rebuiltImmediate = await evaluate(client, `(() => {
    const field = document.querySelector('#otName');
    field.value = 'ASH';
    field.dispatchEvent(new Event('input', { bubbles: true }));
    document.querySelector('#generateBtn').click();
    return {
      codeVisible: document.querySelector('#base64Output').value.length > 0,
      state: document.querySelector('#pkhexVerificationStatus').dataset.state,
    };
  })()`);
  if (!rebuiltImmediate.codeVisible || rebuiltImmediate.state !== 'checking') {
    throw new Error(`Rebuilt result.bytes path did not start asynchronously: ${JSON.stringify(rebuiltImmediate)}`);
  }
  const rebuiltState = await waitFor(client, `(() => {
    const state = document.querySelector('#pkhexVerificationStatus').dataset.state;
    return state === 'verified' || state === 'failed' ? state : '';
  })()`);

  const raceReset = await evaluate(client, `(() => {
    document.querySelector('#codeTargetConsole').click();
    const status = document.querySelector('#pkhexVerificationStatus');
    const wasChecking = status.dataset.state === 'checking';
    document.querySelector('#builderTabTrainer').click();
    const field = document.querySelector('#otName');
    field.value = 'MAY';
    field.dispatchEvent(new Event('input', { bubbles: true }));
    document.querySelector('#builderTabCodes').click();
    return {
      wasChecking,
      idle: status.dataset.state === 'idle' && status.hidden,
      noReport: document.querySelector('#pkhexReportBtn').hidden && document.querySelector('#pkhexRetryBtn').hidden &&
        !document.querySelector('#pkhexVerboseReport').textContent && !document.querySelector('#pkhexChecksList').children.length,
      noCode: !document.querySelector('#base64Output').value && !document.querySelector('#hexOutput').value &&
        !document.querySelector('.base64-box-row') && !document.querySelector('#gbaTextPreviewFont').closest('label').getClientRects().length,
      copyDisabled: document.querySelector('#copyBase64Btn').disabled && document.querySelector('#copyHexBtn').disabled,
      generateAvailable: !document.querySelector('#generateBtn').closest('[hidden]'),
    };
  })()`);
  if (!Object.values(raceReset).every(Boolean)) {
    throw new Error(`An edit did not clear generated output: ${JSON.stringify(raceReset)}`);
  }
  await delay(750);
  const finalState = await evaluate(client, "document.querySelector('#pkhexVerificationStatus').dataset.state");
  if (finalState !== 'idle') throw new Error(`A stale request overwrote the UI: ${finalState}`);

  await client.send('Emulation.setDeviceMetricsOverride', { ...phoneMetrics, width: 360, height: 655 });
  await waitFor(client, "document.body.classList.contains('builder-mobile')");
  await evaluate(client, `(() => {
    const get = id => document.getElementById(id);
    const chooseStep = ${choosePhoneStep};
    const editField = (id, value) => {
      const field = get(id);
      field.value = value;
      field.dispatchEvent(new Event('input', { bubbles: true }));
    };
    const edits = [
      ['Encounter', () => {
        const location = get('metLocation');
        if (!location.selectById(location.value === '88' ? 89 : 88)) throw new Error('Could not select a met location');
      }],
      ['PID & Stats', () => editField('evHp', '4')],
      ['Moves', () => {
        const item = get('item');
        if (!item.selectById(item.value === '1' ? 2 : 1)) throw new Error('Could not select a held item');
      }],
      ['Extras', () => {
        document.querySelector('.contest-stats-section summary').click();
        if (!get('builderPhoneDetailsContent').contains(get('contestCool'))) throw new Error('Contest stats sheet did not open');
        editField('contestCool', '4');
        get('builderPhoneDetails').close();
      }],
    ];
    for (const [step, edit] of edits) {
      chooseStep('Codes');
      get('generateBtn').click();
      if (!get('base64Output').value) throw new Error('Expected generated code before editing ' + step);
      chooseStep(step);
      edit();
      if (get('base64Output').value || get('hexOutput').value || !get('pkhexVerificationStatus').hidden) {
        throw new Error('Editing ' + step + ' left a previous generation visible');
      }
    }
  })()`);
  await client.send('Emulation.setDeviceMetricsOverride', desktopMetrics);
  await waitFor(client, "document.body.classList.contains('builder-desktop')");

  const importedTrainerIdDice = await evaluate(client, `(async () => {
    const { parsePokemonBytes } = await import('./src/lib/gen3/builder.js');
    document.querySelector('#importHexInput').value = ${legalHex};
    document.querySelector('#importHexBtn').click();
    const dice = document.querySelector('#randomizeTrainerIdsBtn');
    if (dice.hidden || dice.disabled) throw new Error('Editable imported trainer IDs must show the dice: ' + JSON.stringify({
      mode: document.querySelector('#encounterMode').value, game: document.querySelector('#originGame').value,
      tidDisabled: document.querySelector('#tid').disabled, sidDisabled: document.querySelector('#sid').disabled,
      tidLock: document.querySelector('#tid').dataset.profileLocked, sidLock: document.querySelector('#sid').dataset.profileLocked,
      species: document.querySelector('#species').value }));
    document.querySelector('#generateBtn').click();
    dice.click();
    const tid = Number(document.querySelector('#tid').value);
    const sid = Number(document.querySelector('#sid').value);
    const cleared = !document.querySelector('#base64Output').value && document.querySelector('#pkhexVerificationStatus').hidden;
    document.querySelector('#generateBtn').click();
    const hex = document.querySelector('#hexOutput').value.replace(/[^0-9a-f]/gi, '').toUpperCase();
    const exported = parsePokemonBytes(hex);
    if (!cleared || hex === ${legalHex} || exported.tid !== tid || exported.sid !== sid) {
      throw new Error('Randomized imported IDs did not clear the output or were not written into the exported bytes');
    }
    return { generatedOutputCleared: true, exportedIdsMatch: true };
  })()`);

  const frlgBoxNames = await evaluate(client, `(async () => {
    const { toBase64Emerald, parseBase64Emerald } = await import('./src/lib/gen3/builder.js');
    const { frlgProfanityFilter } = await import('./src/lib/frlgProfanityFilter.js');
    const { HARDWARE_BLOCKED, HARDWARE_ALLOWED } = await import('./src/lib/fixtures/frlgProfanity.hardware.js');
    if (!document.querySelector('#switchLegacyFilterNotice').hidden) throw new Error('Legacy filter must not be the default');
    for (const input of HARDWARE_BLOCKED) if (!frlgProfanityFilter.check(input)) throw new Error('FRLG hardware blocked: ' + input);
    for (const input of HARDWARE_ALLOWED) if (frlgProfanityFilter.check(input)) throw new Error('FRLG hardware allowed: ' + input);
    const original = Uint8Array.from(${legalHex}.match(/../g).map(b => parseInt(b, 16)));
    const read = () => document.querySelector('#base64Output').value;
    const verify = bytes => {
      const decoded = parseBase64Emerald(read()).bytes;
      if (decoded.length !== 80 || decoded.some((b, i) => b !== bytes[i])) throw new Error('FRLG UI changed Pokemon bytes');
    };
    const load = prefix => {
      const bytes = new Uint8Array(original);
      bytes.set(Uint8Array.from(atob(prefix), c => c.charCodeAt(0)));
      document.querySelector('#importHexInput').value = Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
      document.querySelector('#importHexBtn').click();
      document.querySelector('#codeTargetSwitch').click();
      document.querySelector('#generateBtn').click();
      verify(bytes);
      return bytes;
    };
    load('xxxAAAAA');
    const warning = document.querySelector('#profanityWarning');
    if (getComputedStyle(warning).display === 'none' || !warning.textContent.includes('xxx') || !warning.textContent.includes('could not resolve')) {
      throw new Error('Unresolved FRLG box warning was not displayed');
    }
    document.querySelector('#codeTargetConsole').click();
    if (getComputedStyle(warning).display !== 'none') throw new Error('Console output retained the Switch warning');
    const bytes = load('Rx5XxlIk');
    if (/Box 1:\\s+\\(Rx5XxlIk\\)/.test(read())) throw new Error('FRLG UI did not apply automatic splitting');
    const before = read();
    let manualBox = 0;
    for (let box = 1; box <= 14; box++) {
      if (toBase64Emerald(bytes, { symbolSubstitutionBox: box }).manualSubstitutionCount) { manualBox = box; break; }
    }
    if (!manualBox) throw new Error('No manual-conversion fixture box found');
    document.querySelector('#switchBlockedBoxNumber').value = String(manualBox);
    document.querySelector('#convertSwitchBoxBtn').click();
    verify(bytes);
    if (read() === before || !document.querySelector('#switchBoxConverterStatus').textContent.includes('Converted')) {
      throw new Error('Manual FRLG conversion was not applied');
    }
    document.querySelector('#undoSwitchBoxConversionsBtn').click();
    verify(bytes);
    if (read() !== before) throw new Error('Manual FRLG conversion undo did not restore the generated code');
    return { hardwareCases: HARDWARE_BLOCKED.length + HARDWARE_ALLOWED.length, automaticSplit: true,
      unresolvedWarning: true, consoleWarningHidden: true, manualBox, conversionAndUndoByteExact: true };
  })()`);

  // Exercise the real URL switch and shared warning/repair selection, then use
  // the visible recovery link to return to the normal default.
  const legacyUrl = new URL(targetUrl);
  legacyUrl.searchParams.set('switchFilter', 'legacy');
  legacyUrl.searchParams.set('filterProbe', 'preserved');
  await client.send('Page.navigate', { url: legacyUrl.href });
  await waitFor(client, "location.search.includes('switchFilter=legacy') && document.documentElement?.classList?.contains('builder-ready') === true");
  const filterSelectionProbe = legacy => evaluate(client, `(async () => {
    const { parseBase64Emerald } = await import('./src/lib/gen3/builder.js');
    const bytes = Uint8Array.from(${legalHex}.match(/../g).map(b => parseInt(b, 16)));
    bytes.set(Uint8Array.from(atob('AdpAAAAA'), c => c.charCodeAt(0)));
    document.querySelector('#importHexInput').value = Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
    document.querySelector('#importHexBtn').click();
    document.querySelector('#codeTargetSwitch').click();
    document.querySelector('#generateBtn').click();
    const decoded = parseBase64Emerald(document.querySelector('#base64Output').value).bytes;
    if (decoded.some((b, i) => b !== bytes[i])) throw new Error('Filter selection changed Pokemon bytes');
    const notice = document.querySelector('#switchLegacyFilterNotice');
    const warning = document.querySelector('#profanityWarning');
    const warnedDp = getComputedStyle(warning).display !== 'none' && warning.textContent.includes('"dp"');
    if (notice.hidden !== !${legacy} || warnedDp !== ${legacy}) throw new Error('Warning and repair filter selection disagree');
    const currentLink = document.querySelector('#switchCurrentFilterLink').href;
    const linkUrl = new URL(currentLink);
    if (linkUrl.searchParams.has('switchFilter') || linkUrl.searchParams.get('filterProbe') !== 'preserved') {
      throw new Error('Current-filter link did not preserve unrelated URL parameters');
    }
    return { mode: ${legacy} ? 'legacy' : 'current', warnedDp, byteExact: true, currentLink };
  })()`);
  const legacyFilterSelection = await filterSelectionProbe(true);
  await client.send('Page.navigate', { url: legacyFilterSelection.currentLink });
  await waitFor(client, "!location.search.includes('switchFilter=legacy') && document.documentElement?.classList?.contains('builder-ready') === true");
  const restoredFilterSelection = await filterSelectionProbe(false);

  console.log(JSON.stringify({
    browser: path.basename(chromePath),
    experienceDefaults,
    channelJirachiLanguages,
    trainerIdDice,
    importedTrainerIdDice,
    frlgBoxNames,
    legacyFilterSelection,
    restoredFilterSelection,
    wildEvolutionOrigins,
    immediate,
    gbaReport,
    illegalReport: { result: illegalReport.result, checksum: illegalReport.checksum },
    checksumReport,
    switchEnvironment,
    desktopLayout,
    mobileLayouts,
    rebuiltResultBytesPath: rebuiltState,
    staleRequestDiscarded: true,
  }, null, 2));

  await client.send('Browser.close');
  browserSocket.close();
  await Promise.race([new Promise(resolve => chrome.once('exit', resolve)), delay(3_000)]);
} finally {
  if (browserSocket?.readyState === WebSocket.OPEN) browserSocket.close();
  if (!chrome.killed) chrome.kill();
  await delay(500);

  const expectedPrefix = `${path.resolve(os.tmpdir())}${path.sep}pkhex-builder-ui-`;
  const resolvedProfile = path.resolve(profileDirectory);
  if (!resolvedProfile.startsWith(expectedPrefix)) {
    throw new Error(`Refusing to remove unexpected browser profile path: ${resolvedProfile}`);
  }
  try {
    fs.rmSync(resolvedProfile, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  } catch (error) {
    console.error(`Warning: could not remove temporary browser profile ${resolvedProfile}: ${error.message}`);
  }
}
