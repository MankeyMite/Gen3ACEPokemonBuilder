import { getNationalDexNumber } from './data/nationalDex.gen3.js';
import { getExpGroup } from './data/expGroups.gen3.js';
import { SPECIES_TYPES } from './data/speciesTypes.gen3.js';
import { GEN3_RIBBON_CONTROLS } from './domain/ribbonLegality.js';
import { expForLevel } from './lib/exp.js';
import { connectPhonePageControls } from './builderPhonePages.js';
import { alignBase64PreviewGlyphs } from './lib/gen3/base64CodeDisplay.js';

const desktopQuery = window.matchMedia(document.body.dataset.desktopLayout);
const previewFields = new Set(['gender', 'ability', 'item-input', 'pokerusStatus', ...GEN3_RIBBON_CONTROLS.map(control => control.id)]);
const formatNumber = new Intl.NumberFormat();
let selectStep;
let syncProgress;
let previewFrame;
let progress = {
  originReady: false,
  blockers: {
    builderTabEncounter: { fields: ['species-input'], message: 'Choose a Pokémon to continue.' },
  },
};

function initFullscreenToggle(button) {
  const root = document.documentElement;
  const enter = root.requestFullscreen || root.webkitRequestFullscreen;
  const exit = document.exitFullscreen || document.webkitExitFullscreen;
  const nativeAvailable = Boolean(enter && exit) && (document.fullscreenEnabled ?? document.webkitFullscreenEnabled) !== false;
  const nativeActive = () => Boolean(document.fullscreenElement || document.webkitFullscreenElement);
  let expanded = false;
  let changing = false;

  function update() {
    const active = expanded || nativeActive();
    const entered = active && !document.body.classList.contains('builder-fullscreen');
    const usesExpandedView = expanded || !nativeAvailable;
    document.body.classList.toggle('builder-fullscreen', active);
    button.setAttribute('aria-pressed', String(active));
    button.setAttribute('aria-label', usesExpandedView ? 'Expanded view' : 'Fullscreen');
    button.title = usesExpandedView ? (expanded ? 'Exit expanded view' : 'Expand view')
      : (active ? 'Exit fullscreen' : 'Enter fullscreen');
    if (entered) requestAnimationFrame(() => {
      const display = document.getElementById('base64CodeDisplay');
      const rows = display.querySelector('.base64-box-rows');
      if (rows?.getClientRects().length && getComputedStyle(rows).display === 'grid') {
        display.scrollIntoView({ block: 'start' });
      }
    });
  }

  button.addEventListener('click', async () => {
    if (changing) return;
    changing = true;
    if (nativeActive()) {
      try { await exit.call(document); } catch (_) { /* The browser still controls fullscreen. */ }
    } else if (expanded) {
      expanded = false;
    } else if (nativeAvailable) {
      try { await enter.call(root, { navigationUI: 'hide' }); } catch (_) { expanded = true; }
    } else {
      expanded = true;
    }
    changing = false;
    update();
  });

  document.addEventListener('fullscreenchange', update);
  document.addEventListener('webkitfullscreenchange', update);
  button.disabled = false;
  update();
}

export function initDesktopBuilder() {
  const editor = document.getElementById('builderDesktopEditor');
  const tabs = Array.from(editor.querySelectorAll('[role="tab"]'));
  const panels = tabs.map(tab => document.getElementById(tab.getAttribute('aria-controls')));
  const previous = document.getElementById('builderPreviousStep');
  const next = document.getElementById('builderNextStep');
  const codeActions = document.getElementById('builderCodeFooterActions');
  const message = document.getElementById('builderStepMessage');
  const guidance = document.getElementById('builderGuidanceDock');
  const nav = editor.querySelector('.builder-tabs');
  const panelViewport = editor.querySelector('.builder-panels');
  const scrollHint = document.getElementById('builderScrollHint');
  const statsHeading = document.getElementById('builderStatsHeading');
  const phoneStepCount = document.getElementById('builderPhoneStepCount');
  const phoneStepSelect = document.getElementById('builderPhoneStepSelect');
  const phoneStepSegments = editor.querySelector('.builder-phone-step-segments');
  const fullscreenButton = document.getElementById('builderFullscreenToggle');
  const phoneStepBar = fullscreenButton.parentElement;
  const siteHeader = document.querySelector('.builder-site-header');
  const segments = tabs.map(() => document.createElement('span'));
  phoneStepSegments.replaceChildren(...segments);
  phoneStepSelect.replaceChildren(...tabs.map((tab, index) => new Option(tab.textContent.trim(), index)));
  initFullscreenToggle(fullscreenButton);
  const headerActions = document.querySelector('.builder-header-actions');
  const header = headerActions.parentElement;
  const phoneDiscoveryActions = document.getElementById('builderPhoneDiscoveryActions');
  const importButton = document.getElementById('openImportBtn');
  const legalModeLabel = headerActions.querySelector('.legal-mode-label');
  const legalModeToggle = document.getElementById('legalModeToggle');
  const desktopImportLabel = importButton.textContent;
  const desktopLegalModeLabel = legalModeLabel.textContent;
  const extras = Array.from(document.querySelectorAll('#builderDetailsCard .contest-stats-section, #builderDetailsCard .ribbons-section'));
  for (const node of document.querySelectorAll('[data-builder-dock]')) {
    document.getElementById(node.dataset.builderDock).append(node);
  }
  const languageRow = document.getElementById('builderLanguageRow');
  const trainerFields = languageRow.parentElement;
  const pokemonInfoDock = document.getElementById('builderPokemonInfoDock');
  for (const disclosure of extras) disclosure.name = 'builderExtras';

  const detailsDialog = document.getElementById('builderPhoneDetails');
  const detailsContent = document.getElementById('builderPhoneDetailsContent');
  const detailsTitle = document.getElementById('builderPhoneDetailsTitle');
  const guideDock = document.getElementById('builderGuideDock');
  const phoneGuideDock = document.getElementById('builderPhoneGuideDock');
  const guide = guideDock.querySelector('.how-it-works-card');
  let restoreDetails;
  const detailsPager = connectPhonePageControls(
    detailsContent,
    () => detailsContent.querySelectorAll('.contest-stat-fields :is(.row, #contestSheenStatus)'),
    document.getElementById('builderPhoneDetailsPages'),
  );
  function openDetails(title, content) {
    const position = document.createComment('phone details');
    content.before(position);
    detailsTitle.textContent = title;
    detailsContent.append(content);
    detailsDialog.showModal();
    detailsContent.scrollTop = 0;
    restoreDetails = () => position.replaceWith(content);
    detailsPager.reset();
  }
  detailsDialog.addEventListener('close', () => {
    restoreDetails?.();
    restoreDetails = null;
  });
  for (const disclosure of extras) {
    const summary = disclosure.querySelector('summary');
    summary.addEventListener('click', event => {
      if (desktopQuery.matches) return;
      event.preventDefault();
      openDetails(summary.textContent.trim(), disclosure.querySelector(':scope > div'));
    });
  }

  const searchControls = document.getElementById('pidFinderSearchControls');
  const searchPosition = document.createComment('PID finder search controls');
  searchControls.before(searchPosition);
  const mobileSearchDock = document.getElementById('pidFinderMobileSearchDock');
  const phoneStatActions = document.getElementById('phoneStatActions');
  const [ivHeading, evHeading] = document.querySelectorAll('#statGraph .stat-graph-header-label');
  const randomizeIvs = document.getElementById('randomizeIvsBtn');
  const ivHelp = ivHeading.querySelector('.inline-tooltip');
  const evHelp = evHeading.querySelector('.inline-tooltip');
  let active = 0;
  let phoneEncounterDetails = false;
  let attemptedStep = null;
  let highlightedFields = new Set();
  const codeDisplay = document.getElementById('base64CodeDisplay');
  new ResizeObserver(() => alignBase64PreviewGlyphs(codeDisplay)).observe(codeDisplay);

  let scrollHintFrame = 0;
  function updateScrollHint() {
    if (scrollHintFrame) return;
    scrollHintFrame = requestAnimationFrame(() => {
      scrollHintFrame = 0;
      const { scrollHeight, clientHeight, scrollTop } = panelViewport;
      const overflow = scrollHeight - clientHeight;
      // Exclude the space taken by the hint when checking if the tab needs to scroll.
      scrollHint.hidden = desktopQuery.matches || overflow <= scrollHint.offsetHeight + 1 || overflow - scrollTop <= 1;
      if (isPhoneHatchedPid()) updateNavigation();
    });
  }

  const scrollHintObserver = new ResizeObserver(updateScrollHint);
  scrollHintObserver.observe(panelViewport);
  for (const panel of panels) scrollHintObserver.observe(panel);
  panelViewport.addEventListener('scroll', updateScrollHint, { passive: true });

  function lastAvailableStep() {
    const firstBlocked = tabs.findIndex(tab => progress.blockers[tab.id]);
    return firstBlocked < 0 ? tabs.length - 1 : firstBlocked;
  }

  const isPhoneSetup = () => !desktopQuery.matches && !phoneEncounterDetails;
  const isPhoneHatchedPid = () => !desktopQuery.matches && progress.encounterMode === 'hatched' &&
    tabs[active].id === 'builderTabPid';

  function shouldContinueToStats(last) {
    return isPhoneHatchedPid() && active < last &&
      statsHeading.getBoundingClientRect().bottom > panelViewport.getBoundingClientRect().bottom + 1;
  }

  function updateNavigation() {
    const onCodes = tabs[active].id === 'builderTabCodes';
    codeActions.hidden = !onCodes;
    if (isPhoneSetup()) {
      previous.hidden = true;
      next.hidden = !progress.originReady;
      next.textContent = 'Continue to Encounter Details';
      return;
    }

    const last = lastAvailableStep();
    const needsReturn = active > last;
    const nextIndex = needsReturn ? last : active + 1;
    previous.hidden = active === 0 && desktopQuery.matches;
    const backLabel = active === 0 && !desktopQuery.matches ? 'Change encounter' : 'Back';
    if (previous.textContent !== backLabel) previous.textContent = backLabel;
    next.hidden = onCodes;
    const label = shouldContinueToStats(last) ? 'Continue to Stats'
      : nextIndex < tabs.length ? `${needsReturn ? 'Return to' : 'Continue to'} ${tabs[nextIndex].textContent}`
      : '';
    if (next.textContent !== label) next.textContent = label;
  }

  function updateRequiredHighlights() {
    const blocker = attemptedStep === tabs[active].id ? progress.blockers[attemptedStep] : null;
    if (!blocker) attemptedStep = null;
    const fields = new Set((blocker?.fields || [])
      .map(id => document.getElementById(id))
      .filter(Boolean));

    for (const field of highlightedFields) {
      if (fields.has(field)) continue;
      field.removeAttribute('data-builder-required');
      field.removeAttribute('aria-invalid');
    }
    for (const field of fields) {
      if (highlightedFields.has(field)) continue;
      field.setAttribute('data-builder-required', '');
      if (field.matches('input, select')) field.setAttribute('aria-invalid', 'true');
    }
    highlightedFields = fields;
  }

  syncProgress = () => {
    const last = lastAvailableStep();
    if (!progress.originReady) phoneEncounterDetails = false;
    editor.classList.toggle('phone-encounter-details', phoneEncounterDetails);
    if (last === 0 && active !== 0) {
      active = 0;
      editor.scrollTop = 0;
      panelViewport.scrollTop = 0;
    }
    const needsReturn = active > last;

    tabs.forEach((tab, index) => {
      const selected = index === active;
      tab.disabled = index > last && !selected;
      tab.tabIndex = selected ? 0 : -1;
      tab.setAttribute('aria-selected', String(selected));
      panels[index].hidden = !selected;
      phoneStepSelect.options[index].disabled = tab.disabled;
      segments[index].classList.toggle('is-complete', index <= active);
    });
    phoneStepSelect.disabled = isPhoneSetup();
    phoneStepSelect.value = String(active);
    const stepCount = `Step ${active + 1} of ${tabs.length}`;
    if (phoneStepCount.textContent !== stepCount) phoneStepCount.textContent = stepCount;

    const blocker = progress.blockers[tabs[needsReturn ? last : active].id];
    const instruction = active !== 0 || attemptedStep ? blocker?.message || '' : '';
    guidance.hidden = active !== 0 || Boolean(instruction) || (!desktopQuery.matches && phoneEncounterDetails);
    if (message.textContent !== instruction) message.textContent = instruction;
    message.hidden = !instruction;
    updateNavigation();
    updateRequiredHighlights();
  };

  selectStep = (index, { focus = false, reveal = false, encounterDetails = phoneEncounterDetails } = {}) => {
    if (index < 0 || (!reveal && index > lastAvailableStep())) return;
    const resetScroll = active !== index || phoneEncounterDetails !== encounterDetails;
    active = index;
    phoneEncounterDetails = encounterDetails || index > 0;
    syncProgress();
    if (resetScroll) {
      editor.scrollTop = 0;
      panelViewport.scrollTop = 0;
      if (isPhoneHatchedPid()) updateNavigation();
    }
    if (focus) {
      const target = desktopQuery.matches ? tabs[active] : phoneStepSelect;
      target.focus({ preventScroll: true });
    }
  };

  tabs.forEach((tab, index) => tab.addEventListener('click', () => selectStep(index)));
  phoneStepSelect.addEventListener('change', () => selectStep(Number(phoneStepSelect.value)));
  nav.addEventListener('keydown', event => {
    const last = lastAvailableStep();
    const destinations = {
      ArrowLeft: active > last ? last : (active + last) % (last + 1),
      ArrowRight: (active + 1) % (last + 1),
      Home: 0,
      End: last,
    };
    if (!Object.hasOwn(destinations, event.key)) return;
    event.preventDefault();
    selectStep(destinations[event.key], { focus: true });
  });
  previous.addEventListener('click', () => {
    if (!desktopQuery.matches && active === 0) {
      selectStep(0, { encounterDetails: false });
      next.focus({ preventScroll: true });
      return;
    }
    selectStep(Math.min(active - 1, lastAvailableStep()), { focus: true });
  });
  next.addEventListener('click', () => {
    if (isPhoneSetup()) {
      if (progress.originReady) selectStep(0, { focus: true, encounterDetails: true });
      return;
    }

    const last = lastAvailableStep();
    if (shouldContinueToStats(last)) {
      showPhoneBuilderField(statsHeading);
      statsHeading.focus({ preventScroll: true });
      updateNavigation();
      return;
    }
    if (active < last) {
      selectStep(active + 1, { focus: true });
      return;
    }

    if (!progress.blockers[tabs[last].id]) return;
    attemptedStep = tabs[last].id;
    selectStep(last);
    const field = highlightedFields.values().next().value;
    showPhoneBuilderField(field, 'nearest');
    field?.focus({ preventScroll: true });
  });

  const refreshPreviewFromField = event => {
    if (previewFields.has(event.target.id)) queueBuilderPreview();
  };
  editor.addEventListener('input', refreshPreviewFromField);
  editor.addEventListener('change', refreshPreviewFromField);

  function setLayout() {
    const desktop = desktopQuery.matches;
    (desktop ? pokemonInfoDock : trainerFields).append(languageRow);
    (desktop ? header : phoneDiscoveryActions).append(headerActions);
    (desktop ? siteHeader : phoneStepBar).append(fullscreenButton);
    importButton.textContent = desktop ? desktopImportLabel : 'Import';
    legalModeLabel.textContent = desktop ? desktopLegalModeLabel : 'Legal';
    (desktop ? legalModeToggle.parentElement : legalModeToggle).prepend(legalModeLabel);
    if (desktop) {
      if (detailsDialog.open) detailsDialog.close();
      searchPosition.after(searchControls);
      guideDock.append(guide);
      ivHeading.append(randomizeIvs, ivHelp);
      evHeading.append(evHelp);
    } else {
      if (document.querySelector('#importOverlay [data-import-tab="scan"].active')) {
        document.querySelector('#importOverlay [data-import-tab="smogon"]').click();
      }
      mobileSearchDock.append(searchControls);
      phoneGuideDock.append(guide);
      phoneStatActions.append(randomizeIvs, ivHelp, evHelp);
    }
    document.body.classList.toggle('builder-desktop', desktop);
    document.body.classList.toggle('builder-mobile', !desktop);
    syncProgress();
    queueBuilderPreview();
  }

  desktopQuery.addEventListener('change', setLayout);
  setLayout();
}

export function setDesktopBuilderProgress(state) {
  progress = state;
  syncProgress?.();
  queueBuilderPreview();
}

export function revealDesktopBuilderField(field, { block = 'nearest' } = {}) {
  const panel = field.closest('.builder-panel');
  if (!panel) return false;
  const panels = Array.from(panel.parentElement.children);
  selectStep?.(panels.indexOf(panel), { reveal: true, encounterDetails: !field.closest('#builderSelectionDock') });
  showPhoneBuilderField(field, block);
  return true;
}

export function showPhoneBuilderField(field, block = 'start') {
  if (!desktopQuery.matches) field?.scrollIntoView({ block, inline: 'nearest' });
}

export function showDesktopBuilderCodes() {
  revealDesktopBuilderField(document.getElementById('builderCodesPanel'));
}

function renderPreviewExperience(get, hasEncounter, speciesId, level) {
  const group = getExpGroup(speciesId);
  const levelStart = expForLevel(group, level);
  const value = get('expTotal').value;
  const total = value === '' ? levelStart : Math.max(0, Math.floor(Number(value) || 0));
  const nextLevel = level === 100 ? null : expForLevel(group, level + 1);
  const remaining = nextLevel === null ? 0 : Math.max(0, nextLevel - total);

  get('builderPreviewExpBar').value = !hasEncounter ? 0 : nextLevel === null ? 1
    : Math.min(1, Math.max(0, (total - levelStart) / (nextLevel - levelStart)));
  get('builderPreviewExp').textContent = hasEncounter ? formatNumber.format(total) : '–';
  get('builderPreviewNextExp').textContent = !hasEncounter ? '–' : nextLevel === null ? 'Max level' : formatNumber.format(remaining);
}

export function queueBuilderPreview() {
  if (!desktopQuery.matches || previewFrame) return;
  previewFrame = requestAnimationFrame(() => {
    previewFrame = null;
    const get = id => document.getElementById(id);
    const sprite = get('desktopPokemonPreviewSprite');
    const name = sprite?.alt;
    const preview = get('builderPreview');
    const hasEncounter = progress.originReady;
    const speciesId = Number(get('species').value) || 0;
    const level = Math.max(1, Math.min(100, Math.floor(Number(get('level').value) || 1)));
    const dexNumber = name && getNationalDexNumber(name.startsWith('Unown ') ? 'Unown' : name);
    const optionText = id => {
      const select = get(id);
      return select.value ? select.selectedOptions[0]?.textContent.trim() : '';
    };
    get('builderPreviewName').textContent = name || (progress.originReady ? 'Imported Pokémon' : 'No Pokémon selected');
    get('builderPreviewNumber').textContent = dexNumber ? `#${String(dexNumber).padStart(3, '0')}` : '';
    get('builderPreviewLevel').textContent = hasEncounter ? `Lv. ${level}` : '';
    const gender = hasEncounter ? get('gender').value : '';
    const genderLabel = get('builderPreviewGender');
    genderLabel.dataset.gender = gender;
    genderLabel.hidden = gender !== 'male' && gender !== 'female';
    genderLabel.ariaLabel = genderLabel.hidden ? null : optionText('gender');

    const types = SPECIES_TYPES[speciesId] ?? [];
    const typeGroup = get('builderPreviewTypes');
    typeGroup.hidden = !types.length;
    for (const [index, badge] of Array.from(typeGroup.children).entries()) {
      const type = types[index] || '';
      badge.hidden = !type;
      badge.textContent = type;
      badge.dataset.type = type.toLowerCase();
    }

    const ability = hasEncounter ? optionText('ability') : '';
    const method = get('pokemonOrigin').value === 'hatched' ? 'Hatched' : optionText('pokemonOrigin');
    const origin = hasEncounter ? [method, optionText('originGame')].filter(Boolean).join(' · ') : '';
    get('builderPreviewDetails').hidden = !ability && !origin;
    for (const [id, value] of [['builderPreviewAbility', ability], ['builderPreviewOrigin', origin]]) {
      const detail = get(id);
      detail.textContent = value;
      detail.parentElement.hidden = !value;
    }
    get('builderPreviewTraits').textContent = hasEncounter
      ? [optionText('nature'), get('shiny').checked && 'Shiny'].filter(Boolean).join(' · ')
      : '';

    for (const stat of preview.querySelectorAll('[data-stat-source]')) {
      stat.textContent = hasEncounter ? Number(get(stat.dataset.statSource).textContent) || '–' : '–';
    }

    const ribbons = GEN3_RIBBON_CONTROLS.reduce((count, control) => {
      const field = get(control.id);
      return count + (control.kind === 'rank' ? Number(field.value) || 0 : Number(field.checked));
    }, 0);
    const item = Number(get('item').value) ? get('item-input')?.value : '';
    const pokerus = hasEncounter ? get('pokerusStatus').value : 'none';
    get('builderPreviewItem').textContent = hasEncounter ? item || 'None' : '–';
    get('builderPreviewRibbons').textContent = hasEncounter ? ribbons : '–';
    get('builderPreviewPokerusActive').hidden = pokerus !== 'active';
    get('builderPreviewPokerusCured').hidden = pokerus !== 'cured';
    renderPreviewExperience(get, hasEncounter, speciesId, level);

  });
}
