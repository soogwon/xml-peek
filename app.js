const fileInput = document.querySelector('#file');
const status = document.querySelector('#status');
const workspace = document.querySelector('#workspace');
const rulesView = document.querySelector('#rules');
const rulePanel = document.querySelector('#rule-panel');
const languagePanel = document.querySelector('#language-panel');
const sourceLanguage = document.querySelector('#source-language');
const targetLanguage = document.querySelector('#target-language');
const editHint = document.querySelector('#edit-hint');
const multilingualHint = document.querySelector('#multilingual-hint');
const segmentsView = document.querySelector('#segments');
const downloadButton = document.querySelector('#download');
const pageSizeInput = document.querySelector('#page-size');
const previousPage = document.querySelector('#previous-page');
const nextPage = document.querySelector('#next-page');
const xmlNamespace = 'http://www.w3.org/XML/1998/namespace';
const xmlnsNamespace = 'http://www.w3.org/2000/xmlns/';
const itsNamespace = 'http://www.w3.org/2005/11/its';
const textAttributes = new Set(['alt', 'aria-label', 'description', 'label', 'placeholder', 'summary', 'title', 'tooltip']);
const technicalElements = new Set(['code', 'email', 'file', 'filename', 'id', 'key', 'path', 'script', 'style', 'uri', 'url', 'uuid', 'version']);

let activeFile;
let loadSequence = 0;
let pageIndex = 0;

for (const selector of [sourceLanguage, targetLanguage]) {
  selector.addEventListener('change', () => {
    updateLanguageOptions(selector === sourceLanguage);
    pageIndex = 0;
    renderRows();
  });
}

const pageSize = () => Number(pageSizeInput.value);
previousPage.addEventListener('click', () => showPage(pageIndex - 1));
nextPage.addEventListener('click', () => showPage(pageIndex + 1));
pageSizeInput.addEventListener('change', () => showPage(0));

function showPage(index) {
  pageIndex = index;
  renderPage();
  segmentsView.closest('table').scrollIntoView({ block: 'start' });
}

const upload = document.querySelector('#upload');
const dropZone = document.querySelector('#drop-zone');

document.querySelector('#home-link').addEventListener('click', event => {
  if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  loadSequence++;
  fileInput.value = '';
  showUpload();
  window.scrollTo(0, 0);
});

function showUpload() {
  activeFile = null;
  pageIndex = 0;
  workspace.hidden = true;
  upload.hidden = false;
  rulesView.replaceChildren();
  segmentsView.replaceChildren();
  upload.append(status);
  setStatus('');
}
document.querySelector('#open-another').addEventListener('click', () => fileInput.click());

fileInput.addEventListener('change', () => {
  loadFile(fileInput.files[0]);
  fileInput.value = '';
});
dropZone.addEventListener('dragover', event => {
  if (!event.dataTransfer.types.includes('Files')) return;
  event.preventDefault();
  dropZone.classList.add('dragging');
});
dropZone.addEventListener('dragleave', () => dropZone.classList.remove('dragging'));
dropZone.addEventListener('drop', event => {
  event.preventDefault();
  dropZone.classList.remove('dragging');
  loadFile(event.dataTransfer.files[0]);
});

// Browsers use different namespaces for the parser's error element.
const parserErrorNamespace = new DOMParser().parseFromString('<invalid>', 'application/xml')
  .getElementsByTagNameNS('*', 'parsererror')[0]?.namespaceURI;

function hasXmlError(doc) {
  return doc.getElementsByTagNameNS(parserErrorNamespace ?? '*', 'parsererror').length > 0;
}

async function loadFile(file) {
  if (!file) return;
  const sequence = ++loadSequence;
  showUpload();
  try {
    const buffer = await file.arrayBuffer();
    if (sequence !== loadSequence) return;
    const xmlText = decodeXml(buffer);
    const { text, doctype, marker, rootName } = separateDoctype(xmlText);
    const documentXml = new DOMParser().parseFromString(text, 'application/xml');
    if (hasXmlError(documentXml)) {
      throw new Error(doctype
        ? 'DTD 없이 이 DITA 파일을 읽을 수 없습니다. 외부 엔티티 참조나 XML 문법을 확인하세요.'
        : 'XML 문법 오류가 있습니다. 태그의 시작과 끝, 속성의 따옴표를 확인하세요.');
    }

    const isResx = detectResx(documentXml, file.name);
    const isDita = !isResx && detectDita(documentXml, file.name);
    if (doctype && !isDita) throw new Error('DOCTYPE이 있는 파일은 DITA 문서만 열 수 있습니다.');
    if (doctype && rootName !== documentXml.documentElement.tagName) {
      throw new Error('DOCTYPE의 요소 이름이 DITA 문서의 루트 요소와 일치하지 않습니다.');
    }
    const extension = isResx ? 'resx' : isDita && /\.dita$/i.test(file.name) ? 'dita' : 'xml';
    activeFile = { name: file.name, documentXml, isResx, isDita, doctype, marker, extension, rules: new Map(), drafts: new Map(), rows: [] };
    updateDownloadLabel();
    pageIndex = 0;
    collectRules(activeFile);
    const multilingual = Boolean(activeFile.languageGroups);
    rulePanel.hidden = multilingual;
    languagePanel.hidden = !multilingual;
    editHint.hidden = multilingual;
    multilingualHint.hidden = !multilingual;
    if (multilingual) updateLanguageOptions(true);
    else renderRules();
    renderRows();
    document.querySelector('#filename').textContent = file.name;
    workspace.querySelector('.file-bar').after(status);
    workspace.hidden = false;
    upload.hidden = true;
    if (multilingual) setStatus('언어 속성이 있는 항목을 감지했습니다.');
    else if (!activeFile.rules.size) setStatus('번역 대상으로 선택할 본문이나 속성을 찾지 못했습니다.');
    else if (isDita) setStatus(doctype
      ? '외부 DTD 없이 DITA를 열었습니다. 다운로드 사본에는 원래 DOCTYPE이 유지됩니다.'
      : 'DITA의 번역 가능한 제목과 문단을 선택했습니다.');
    else if (isResx) setStatus('RESX 문자열 리소스를 번역 대상으로 선택했습니다.');
    else if (!activeFile.rows.length) setStatus('자동으로 선택된 항목이 없습니다. 아래에서 번역 대상을 선택하세요.');
  } catch (error) {
    if (sequence === loadSequence) setStatus(error.message, true);
  }
}

function separateDoctype(xml) {
  const prolog = xml.match(/^(?:[\t\n\r ]|<!--[\s\S]*?-->|<\?[\s\S]*?\?>)*/)[0];
  const start = prolog.length;
  const remainder = xml.slice(start);
  if (!remainder.startsWith('<!DOCTYPE')) {
    return { text: xml };
  }

  // Only a bare declaration or an external PUBLIC/SYSTEM identifier is accepted.
  const declaration = /^<!DOCTYPE\s+([^\s<>\[\]"']+)(?:\s+(?:SYSTEM\s+(?:"[^"]*"|'[^']*')|PUBLIC\s+(?:"[^"]*"|'[^']*')\s+(?:"[^"]*"|'[^']*')))?\s*>/.exec(remainder);
  if (!declaration) throw new Error('내부 DTD 선언이 들어 있거나 DOCTYPE 문법이 올바르지 않습니다.');

  // Keep the declaration's position in the prolog without passing it to DOMParser.
  const [doctype, rootName] = declaration;
  let markerName = 'xml-peek-doctype';
  while (xml.includes(`<?${markerName}`)) markerName += '-';
  const marker = `<?${markerName} preserve?>`;
  const after = remainder.slice(doctype.length);
  const remainingProlog = after.match(/^(?:[\t\n\r ]|<!--[\s\S]*?-->|<\?[\s\S]*?\?>)*/)[0];
  if (after.slice(remainingProlog.length).startsWith('<!DOCTYPE')) {
    throw new Error('DOCTYPE 선언은 한 번만 사용할 수 있습니다.');
  }
  return { text: prolog + marker + after, doctype, marker, rootName };
}

function decodeXml(buffer) {
  const bytes = new Uint8Array(buffer);
  const signature = bytes.slice(0, 4).join(',');
  const utf16 = bytes[0] === 255 && bytes[1] === 254 || signature.startsWith('60,0,')
    ? 'utf-16le' : bytes[0] === 254 && bytes[1] === 255 || signature.startsWith('0,60,') ? 'utf-16be' : null;
  const header = new TextDecoder(utf16 || 'utf-8').decode(bytes.slice(0, 1024));
  const declared = /^<\?xml\s[^?]*\bencoding\s*=\s*['"]([^'"]+)['"]/i.exec(header);
  try {
    return new TextDecoder(utf16 || declared?.[1] || 'utf-8', { fatal: true }).decode(buffer);
  } catch {
    throw new Error('파일의 문자 인코딩을 읽을 수 없습니다.');
  }
}

function androidResourceOf(element) {
  const root = element.ownerDocument.documentElement;
  if (root.localName !== 'resources' || root.namespaceURI || element === root) return null;
  let resource = element;
  while (resource.parentElement && resource.parentElement !== root) {
    resource = resource.parentElement;
  }
  return resource.parentElement === root && !resource.namespaceURI ? resource : null;
}

function androidPluralItem(element) {
  const resource = androidResourceOf(element);
  return resource?.localName === 'plurals' && element.parentElement === resource &&
    element.localName === 'item' && !element.namespaceURI ? resource : null;
}

function translationBlocked(element) {
  if (androidResourceOf(element)?.getAttribute('translatable') === 'false') return true;
  for (let node = element; node; node = node.parentElement) {
    const translate = node.getAttributeNS(itsNamespace, 'translate') ?? node.getAttribute('translate');
    if (/^(?:no|false|0)$/i.test(translate?.trim() || '') ||
        (technicalElements.has(node.localName.toLowerCase()) &&
          (node === element || node.localName.toLowerCase() !== 'file'))) return true;
  }
  return false;
}

function looksLikeText(value) {
  const text = value.trim();
  if (/^(?:true|false|null|undefined)$/i.test(text) ||
      /^(?:[a-z][\w+.-]*:\/\/|mailto:|(?:\.{1,2})?[\\/]|[a-z]:[\\/]|www\.)\S+$/i.test(text) ||
      /^[^\s@]+@[^\s@]+\.[^\s@]+$/u.test(text) ||
      /^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i.test(text) ||
      /^[\p{L}\d]+(?:[_.][\p{L}\d]+)+$/u.test(text)) return false;
  return /\p{L}/u.test(text.replace(/\$?\{[^{}]+\}|%(?:\d+\$)?[a-z]/gi, ''));
}

function suggestTranslation(element, attribute) {
  if (translationBlocked(element)) return false;
  const value = attribute ? attribute.value : element.textContent;
  if (androidResourceOf(element) && /^@(?:[\w.]+:)?string\/[\w.]+$/.test(value.trim())) return false;
  if (attribute) {
    return !attribute.namespaceURI && textAttributes.has(attribute.localName.toLowerCase()) && looksLikeText(attribute.value);
  }
  // A selected body exposes its descendants in the same Target field.
  if ([...element.getElementsByTagName('*')].some(translationBlocked)) return false;
  return androidPluralItem(element) ? Boolean(value.trim()) : looksLikeText(value);
}

function detectResx(documentXml, filename) {
  const root = documentXml.documentElement;
  const isResxFilename = /\.resx$/i.test(filename);
  const isResxRoot = root.localName === 'root' && !root.namespaceURI;
  if (isResxFilename && !isResxRoot) throw new Error('RESX 파일의 루트 요소는 <root>여야 합니다.');
  return isResxFilename || (isResxRoot && [...root.children].some(node =>
    !node.namespaceURI && node.localName === 'resheader' &&
    node.getAttribute('name') === 'resmimetype' && node.textContent.trim() === 'text/microsoft-resx'
  ));
}

function resxStringData(value) {
  const data = value.parentElement;
  const root = value.ownerDocument.documentElement;
  if (value.localName !== 'value' || value.namespaceURI || value.childElementCount || !value.textContent.trim() ||
      data?.localName !== 'data' || data.namespaceURI || data.parentElement !== root ||
      !data.getAttribute('name')?.trim() || data.hasAttribute('mimetype')) return null;
  const type = data.getAttribute('type');
  return !type || type.split(',')[0].trim() === 'System.String' ? data : null;
}

const ditaTopics = new Set(['dita', 'topic', 'concept', 'task', 'reference', 'troubleshooting', 'glossentry']);
const ditaBlocks = new Set(['title', 'shortdesc', 'p', 'li', 'step', 'cmd', 'info', 'entry', 'stentry', 'note', 'dt', 'dd']);
const ditaCode = new Set(['codeph', 'codeblock', 'apiname', 'filepath', 'systemoutput', 'userinput']);

function detectDita(xml, filename) {
  const root = xml.documentElement;
  return /\.dita$/i.test(filename) || (!root.namespaceURI && ditaTopics.has(root.localName));
}

function ditaBlock(element) {
  return !element.namespaceURI && ditaBlocks.has(element.localName) &&
    !translationBlocked(element) && Boolean(element.textContent.trim()) &&
    ![...element.getElementsByTagName('*')].some(child => !child.namespaceURI && ditaBlocks.has(child.localName));
}

function lockedDitaNode(node) {
  return node.nodeType === Node.ELEMENT_NODE &&
    (translationBlocked(node) || ditaCode.has(node.localName));
}

function languageOf(element) {
  const lang = element.getAttributeNS(xmlNamespace, 'lang') ?? element.getAttribute('lang');
  const code = lang?.trim().toLowerCase();
  return code && /^[a-z]{2,8}(?:-[a-z0-9]{1,8})*$/.test(code) ? code : null;
}

function collectLanguageGroups(file) {
  const byParent = new Map();
  file.elements.forEach((element, index) => {
    const language = languageOf(element);
    const parent = element.parentElement;
    if (!parent || !language || translationBlocked(element)) return;
    if ([...element.getElementsByTagName('*')].some(languageOf)) return;
    if (!byParent.has(parent)) byParent.set(parent, new Map());
    const siblings = byParent.get(parent);
    const name = JSON.stringify([element.namespaceURI, element.localName]);
    if (!siblings.has(name)) siblings.set(name, { entries: new Map(), duplicate: false });
    const group = siblings.get(name);
    if (group.entries.has(language)) group.duplicate = true;
    group.entries.set(language, {
      element, index, attribute: null, resourceName: parent.getAttribute('id') || parent.getAttribute('name'),
    });
  });
  const groups = [...byParent.values()].flatMap(siblings => [...siblings.values()])
    .filter(group => !group.duplicate && group.entries.size > 1)
    .map(group => group.entries);
  if (!groups.length) return;
  file.languageGroups = groups;
  file.languages = [...new Set(groups.flatMap(group => [...group.keys()]))];
}

function updateLanguageOptions(sourceChanged) {
  const languages = activeFile.languages;
  if (!sourceLanguage.options.length || !languages.includes(sourceLanguage.value) ||
      sourceLanguage.options.length !== languages.length) {
    sourceLanguage.replaceChildren(...languages.map(code => new Option(code, code)));
  }
  const selectedTarget = targetLanguage.value;
  if (sourceChanged) {
    const targets = languages.filter(code => code !== sourceLanguage.value);
    targetLanguage.replaceChildren(...targets.map(code => new Option(code, code)));
    if (targets.includes(selectedTarget)) targetLanguage.value = selectedTarget;
  }
}

function collectRules(file) {
  file.elements = [...file.documentXml.getElementsByTagName('*')];
  sourceLanguage.replaceChildren();
  targetLanguage.replaceChildren();
  if (!file.isResx && !file.isDita && !androidResourceOf(file.elements[1] || file.elements[0])) {
    collectLanguageGroups(file);
    if (file.languageGroups) return;
  }
  file.elements.forEach((element, index) => {
    const name = [element.namespaceURI, element.localName];
    const add = (key, label, attribute = null, resourceName = null) => {
      if (!file.rules.has(key)) file.rules.set(key, { label, entries: [] });
      const selected = file.isResx || file.isDita || suggestTranslation(element, attribute);
      file.rules.get(key).entries.push({ index, element, attribute, resourceName, selected });
    };
    if (file.isDita) {
      if (ditaBlock(element)) add(JSON.stringify(name), () => uiText(`<${element.tagName}> 본문`, `<${element.tagName}> text`));
      return;
    }
    if (file.isResx) {
      const data = resxStringData(element);
      if (data) add('resx-strings', 'RESX 문자열 값', null, data.getAttribute('name'));
      return;
    }
    // Source and plural forms can be entirely wrapped in an inline element.
    const plural = androidPluralItem(element);
    const hasBody = plural || element.localName.toLowerCase() === 'source'
      ? Boolean(element.textContent.trim())
      : [...element.childNodes].some(node => isText(node) && node.nodeValue.trim());
    if (hasBody && plural) add(JSON.stringify([...name, 'plurals']), '<plurals> 복수형 항목');
    else if (hasBody) add(JSON.stringify(name), () => uiText(`<${element.tagName}> 본문`, `<${element.tagName}> text`));
    for (const attribute of element.attributes) {
      if (!attribute.value.trim() || attribute.namespaceURI === xmlnsNamespace || attribute.namespaceURI === xmlNamespace) continue;
      add(JSON.stringify([...name, attribute.namespaceURI, attribute.localName]), `<${element.tagName}> @${attribute.name}`, attribute);
    }
  });
}

function renderRules() {
  rulesView.replaceChildren(...[...activeFile.rules.values()].map(rule => {
    const label = document.createElement('label');
    const input = document.createElement('input');
    input.type = 'checkbox';
    const description = document.createTextNode('');
    const updateLabel = () => {
      const selected = rule.entries.filter(entry => entry.selected).length;
      input.checked = selected === rule.entries.length;
      input.indeterminate = selected > 0 && !input.checked;
      const count = input.indeterminate ? `${selected}/${rule.entries.length}` : rule.entries.length;
      description.textContent = ` ${typeof rule.label === 'function' ? rule.label() : uiText(rule.label)} (${count})`;
    };
    updateLabel();
    input.addEventListener('change', () => {
      for (const entry of rule.entries) entry.selected = input.checked;
      updateLabel();
      pageIndex = 0;
      renderRows();
    });
    label.append(input, description);
    return label;
  }));
}

function renderRows() {
  const file = activeFile;
  if (file.languageGroups) {
    file.rows = file.languageGroups.flatMap(group => {
      const source = group.get(sourceLanguage.value);
      const target = group.get(targetLanguage.value);
      if (!source || !target) return [];
      target.sourceElement = source.element;
      return [target];
    });
    renderPage();
    return;
  }
  const selected = [...file.rules.values()].flatMap(rule => rule.entries.filter(entry => entry.selected));
  const selectedBodies = new Set(selected.filter(entry => !entry.attribute).map(entry => entry.element));
  file.rows = selected.filter(entry => {
    if (entry.attribute) return true;
    for (let parent = entry.element.parentElement; parent; parent = parent.parentElement) {
      if (selectedBodies.has(parent)) return false;
    }
    return true;
  }).sort((a, b) => a.index - b.index);

  renderPage();
}

function renderPage() {
  const file = activeFile;
  const size = pageSize();
  const total = file.rows.length;
  const pageCount = Math.ceil(total / size);
  pageIndex = Math.min(Math.max(0, pageIndex), Math.max(0, pageCount - 1));
  const start = pageIndex * size;
  const end = Math.min(start + size, total);
  segmentsView.replaceChildren(...file.rows.slice(start, end).map((entry, pageOffset) => {
    const protectInline = file.isDita ? lockedDitaNode : undefined;
    entry.content ??= entry.attribute ? { source: entry.attribute.value, tokens: [] } : inlineContent(entry.element, undefined, protectInline);
    const row = document.createElement('tr');
    const location = document.createElement('td');
    const path = xmlPath(entry.element) + (entry.attribute ? `/@${entry.attribute.name}` : '');
    const plural = !entry.attribute && androidPluralItem(entry.element);
    const quantity = plural ? entry.element.getAttribute('quantity') : null;
    const resourceLabel = entry.resourceName || (quantity ? `${plural.getAttribute('name') || uiText('복수형')} · ${quantity}` : '');
    if (resourceLabel) {
      const label = document.createElement('strong');
      label.className = 'plural-label';
      label.textContent = resourceLabel;
      location.append(label);
    }
    location.append(path);
    const source = document.createElement('td');
    source.textContent = entry.sourceElement ? inlineContent(entry.sourceElement).source : entry.content.source;
    const target = document.createElement('td');
    const parseArguments = file.isResx ? resxFormatArgumentsIn : androidFormatArgumentsIn;
    const formatArguments = file.isResx ? parseArguments(entry.content.source) : androidFormatSource(entry);
    const input = document.createElement('textarea');
    input.setAttribute('aria-label', `Target: ${resourceLabel ? resourceLabel + ' · ' : ''}${path}`);
    input.value = file.drafts.get(entry) ?? (entry.sourceElement ? entry.content.source : '');
    const error = document.createElement('span');
    error.className = 'error';
    error.id = `translation-error-${start + pageOffset}`;
    const warning = document.createElement('span');
    warning.className = 'format-warning';
    warning.id = `format-warning-${start + pageOffset}`;
    warning.setAttribute('aria-live', 'polite');
    input.setAttribute('aria-describedby', `${error.id} ${warning.id}`);
    const validate = () => {
      const valid = validTranslation(input.value, entry.content);
      error.textContent = valid ? '' : uiText('Source에 표시된 태그 표식을 빠짐없이 같은 순서로 입력하세요.');
      input.setAttribute('aria-invalid', String(!valid));
      warning.textContent = formatArgumentWarning(formatArguments, input.value, parseArguments);
      row.classList.toggle('has-format-warning', Boolean(warning.textContent));
    };
    input.addEventListener('input', () => {
      file.drafts.set(entry, input.value);
      validate();
    });
    validate();
    target.append(input, error, warning);
    row.append(location, source, target);
    return row;
  }));
  document.querySelector('#count').textContent = total ? uiText(`${start + 1}–${end} / 전체 ${total}개`, `${start + 1}–${end} of ${total}`) : uiText('번역 항목 0개');
  document.querySelector('#page-number').textContent = pageCount ? uiText(`${pageIndex + 1} / ${pageCount} 페이지`, `Page ${pageIndex + 1} of ${pageCount}`) : uiText('0 / 0 페이지');
  previousPage.disabled = pageIndex === 0;
  nextPage.disabled = pageIndex + 1 >= pageCount;
  downloadButton.disabled = !file.rows.length;
}

function xmlPath(element) {
  const steps = [];
  for (let node = element; node; node = node.parentElement) {
    let position = 1;
    for (let sibling = node.previousElementSibling; sibling; sibling = sibling.previousElementSibling) {
      if (sibling.localName === node.localName && sibling.namespaceURI === node.namespaceURI) position++;
    }
    steps.unshift(`${node.tagName}[${position}]`);
  }
  return '/' + steps.join('/');
}

function isText(node) {
  return node.nodeType === Node.TEXT_NODE || node.nodeType === Node.CDATA_SECTION_NODE;
}

function inlineContent(element, prefix, protectInline = () => false) {
  if (!prefix) {
    prefix = '⟦';
    while (element.textContent.includes(prefix)) prefix += '⟦';
  }
  const tokens = [];
  const parts = [];
  let number = 0;
  const add = (id, edge, node) => {
    const marker = `${prefix}${edge === 'close' ? '/' : ''}${id}${edge === 'single' ? '/' : ''}⟧`;
    tokens.push({ marker, edge, node });
    parts.push(marker);
  };
  function visit(parent) {
    for (const node of parent.childNodes) {
      if (isText(node)) {
        parts.push(node.nodeValue);
      } else {
        const id = ++number;
        if (node.nodeType === Node.ELEMENT_NODE && node.hasChildNodes() && !protectInline(node)) {
          add(id, 'open', node);
          visit(node);
          add(id, 'close', node);
        } else {
          add(id, 'single', node);
        }
      }
    }
  }
  visit(element);
  return { source: parts.join(''), tokens, prefix };
}

function markerPattern(prefix) {
  return new RegExp(`(${prefix}/?\\d+/?⟧)`, 'g');
}

function validTranslation(value, content) {
  if (!value || !content.tokens.length) return true;
  const markers = value.match(markerPattern(content.prefix)) || [];
  return markers.length === content.tokens.length &&
    markers.every((marker, index) => marker === content.tokens[index].marker);
}

function androidFormatSource({ element, attribute, content }) {
  const resource = androidResourceOf(element);
  if (attribute || !resource || element.namespaceURI ||
      (element !== resource && element.parentElement !== resource) ||
      element.getAttribute('formatted') === 'false' || resource.getAttribute('formatted') === 'false') return [];
  const isString = element === resource && (element.localName === 'string' ||
    (element.localName === 'item' && element.getAttribute('type') === 'string'));
  const isStringItem = element.localName === 'item' && ['plurals', 'string-array'].includes(resource.localName);
  return isString || isStringItem ? androidFormatArgumentsIn(content.source) : [];
}

function androidFormatArgumentsIn(text) {
  const argumentsFound = [];
  let ordinaryIndex = 0;
  let previousIndex;
  const specifier = /%(?:([1-9]\d*)\$)?([-#+ 0,(<]*)(?:\d+)?(?:\.\d+)?([tT][a-zA-Z]|[bBhHsScCdoxXeEfgGaA%n])/g;
  for (const [token, explicitIndex, flags, conversion] of text.matchAll(specifier)) {
    if (conversion === '%' || conversion === 'n') continue;
    const index = flags.includes('<') ? previousIndex : explicitIndex || String(++ordinaryIndex);
    previousIndex = index;
    const type = conversion.length === 2 ? `t${conversion[1]}` : conversion.toLowerCase();
    argumentsFound.push({ index, type, token });
  }
  return argumentsFound;
}

function resxFormatArgumentsIn(text) {
  // An escaped opening brace is consumed before looking for a numbered argument.
  const items = text.matchAll(/\{\{|\}\}|\{(\d+)\s*(?:,\s*[+-]?\d+\s*)?(?::[^{}]*)?\}/g);
  return [...items].flatMap(([token, index]) =>
    index === undefined ? [] : [{ index: Number(index), token }]
  );
}

function formatArgumentWarning(expected, target, parseArguments) {
  if (!expected.length || !target.trim()) return '';
  const remaining = parseArguments(target);
  const missing = expected.filter(argument => {
    const index = remaining.findIndex(candidate => candidate.index === argument.index && candidate.type === argument.type);
    if (index === -1) return true;
    remaining.splice(index, 1);
    return false;
  });
  const warnings = [];
  for (const argument of missing) {
    const replacement = remaining.findIndex(candidate => candidate.index === argument.index);
    if (replacement === -1) {
      warnings.push(uiText(`누락 ${argument.token}`, `Missing ${argument.token}`));
    } else {
      warnings.push(uiText(`타입 변경 ${argument.token} → ${remaining[replacement].token}`, `Type changed from ${argument.token} to ${remaining[replacement].token}`));
      remaining.splice(replacement, 1);
    }
  }
  for (const argument of remaining) warnings.push(uiText(`추가 ${argument.token}`, `Extra ${argument.token}`));
  return warnings.length ? uiText(`서식 인자 확인: ${warnings.join(', ')}`, `Check format arguments: ${warnings.join(', ')}`) : '';
}

function replaceBody(element, value, prefix, protectInline) {
  if (!prefix) {
    element.textContent = value;
    return;
  }
  const { tokens } = inlineContent(element, prefix, protectInline);
  const parts = value.split(markerPattern(prefix));
  element.replaceChildren();
  const stack = [element];
  parts.forEach((part, index) => {
    const parent = stack.at(-1);
    if (index % 2 === 0) {
      if (part) parent.append(element.ownerDocument.createTextNode(part));
      return;
    }
    const token = tokens[(index - 1) / 2];
    if (token.edge === 'close') {
      stack.pop();
    } else {
      parent.append(token.node);
      if (token.edge === 'open') {
        token.node.replaceChildren();
        stack.push(token.node);
      }
    }
  });
}

downloadButton.addEventListener('click', () => {
  const file = activeFile;
  const invalidIndex = file.rows.findIndex(entry => {
    const value = file.drafts.get(entry);
    return value && !validTranslation(value, entry.content);
  });
  if (invalidIndex !== -1) {
    showPage(Math.floor(invalidIndex / pageSize()));
    segmentsView.rows[invalidIndex % pageSize()].querySelector('textarea').focus();
    setStatus('태그 표식을 확인한 뒤 다시 다운로드하세요.', true);
    return;
  }
  const edited = file.documentXml.cloneNode(true);
  const elements = [...edited.getElementsByTagName('*')];
  for (const entry of file.rows) {
    const value = file.drafts.get(entry);
    if (!value) continue;
    const element = elements[entry.index];
    if (entry.attribute) {
      element.setAttributeNS(entry.attribute.namespaceURI, entry.attribute.name, value);
    } else {
      replaceBody(element, value, entry.content.tokens.length ? entry.content.prefix : null,
        file.isDita ? lockedDitaNode : undefined);
    }
  }
  const serialized = '<?xml version="1.0" encoding="UTF-8"?>\n' + new XMLSerializer().serializeToString(edited);
  const verified = new DOMParser().parseFromString(serialized, 'application/xml');
  if (hasXmlError(verified)) {
    setStatus('수정한 내용에 XML에서 사용할 수 없는 문자가 있습니다.', true);
    return;
  }
  const content = file.doctype ? serialized.replace(file.marker, () => file.doctype) : serialized;
  const url = URL.createObjectURL(new Blob([content], { type: 'application/xml;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = `${file.name.replace(/\.(?:xml|resx|dita)$/i, '')}-translated.${file.extension}`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  const type = file.extension.toUpperCase();
  setStatus(`번역 ${type} 사본을 다운로드했습니다.`, false, `Downloaded the translated ${type} copy.`);
});

let statusMessage = '';
let statusEnglish;

function setStatus(message, error = false, english) {
  statusMessage = message;
  statusEnglish = english;
  status.textContent = uiText(message, english);
  status.classList.toggle('error', error);
}

function updateDownloadLabel() {
  const type = activeFile.extension.toUpperCase();
  downloadButton.textContent = uiText(`번역 ${type} 다운로드`, `Download translated ${type}`);
}

document.addEventListener('localechange', () => {
  status.textContent = uiText(statusMessage, statusEnglish);
  if (!activeFile) return;
  updateDownloadLabel();
  if (!activeFile.languageGroups) renderRules();
  // Read the existing rows and drafts without changing XML language choices.
  renderPage();
});
