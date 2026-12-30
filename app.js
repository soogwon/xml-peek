const fileInput = document.querySelector('#file');
const status = document.querySelector('#status');
const workspace = document.querySelector('#workspace');
const rulesView = document.querySelector('#rules');
const segmentsView = document.querySelector('#segments');
const downloadButton = document.querySelector('#download');
const xmlNamespace = 'http://www.w3.org/XML/1998/namespace';
const xmlnsNamespace = 'http://www.w3.org/2000/xmlns/';

let activeFile;
let loadSequence = 0;

fileInput.addEventListener('change', async () => {
  const file = fileInput.files[0];
  if (!file) return;
  const sequence = ++loadSequence;
  workspace.hidden = true;
  activeFile = null;
  try {
    const buffer = await file.arrayBuffer();
    if (sequence !== loadSequence) return;
    const xmlText = decodeXml(buffer);
    const documentXml = new DOMParser().parseFromString(xmlText, 'application/xml');
    if (documentXml.getElementsByTagNameNS('http://www.mozilla.org/newlayout/xml/parsererror.xml', 'parsererror').length) {
      throw new Error('XML 문법 오류가 있습니다. 태그의 시작과 끝, 속성의 따옴표를 확인하세요.');
    }
    if (documentXml.doctype) throw new Error('DTD가 있는 XML은 이 편집기에서 열 수 없습니다.');
    activeFile = { name: file.name, documentXml, rules: new Map(), drafts: new Map(), rows: [] };
    collectRules(activeFile);
    renderRules();
    renderRows();
    workspace.hidden = false;
    setStatus(activeFile.rules.size ? file.name : '번역 대상으로 선택할 본문이나 속성을 찾지 못했습니다.');
  } catch (error) {
    if (sequence === loadSequence) setStatus(error.message, true);
  }
});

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

function collectRules(file) {
  file.elements = [...file.documentXml.getElementsByTagName('*')];
  file.elements.forEach((element, index) => {
    const name = [element.namespaceURI, element.localName];
    const add = (key, label, attribute = null) => {
      if (!file.rules.has(key)) file.rules.set(key, { label, entries: [] });
      file.rules.get(key).entries.push({ index, element, attribute });
    };
    if ([...element.childNodes].some(node => isText(node) && node.nodeValue.trim())) {
      add(JSON.stringify(name), `<${element.tagName}> 본문`);
    }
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
    input.addEventListener('change', () => {
      rule.selected = input.checked;
      renderRows();
    });
    label.append(input, ` ${rule.label} (${rule.entries.length})`);
    return label;
  }));
}

function renderRows() {
  const file = activeFile;
  const selected = [...file.rules.values()].filter(rule => rule.selected).flatMap(rule => rule.entries);
  const selectedBodies = new Set(selected.filter(entry => !entry.attribute).map(entry => entry.element));
  file.rows = selected.filter(entry => {
    if (entry.attribute) return true;
    for (let parent = entry.element.parentElement; parent; parent = parent.parentElement) {
      if (selectedBodies.has(parent)) return false;
    }
    return true;
  }).sort((a, b) => a.index - b.index);

  segmentsView.replaceChildren(...file.rows.map(entry => {
    entry.content ??= entry.attribute ? { source: entry.attribute.value, tokens: [] } : inlineContent(entry.element);
    const row = document.createElement('tr');
    const location = document.createElement('td');
    location.textContent = xmlPath(entry.element) + (entry.attribute ? `/@${entry.attribute.name}` : '');
    const source = document.createElement('td');
    source.textContent = entry.content.source;
    const target = document.createElement('td');
    const input = document.createElement('textarea');
    input.setAttribute('aria-label', `Target: ${location.textContent}`);
    input.value = file.drafts.get(entry) || '';
    const error = document.createElement('span');
    error.className = 'error';
    error.id = `translation-error-${file.elements.length + file.rows.indexOf(entry)}`;
    input.setAttribute('aria-describedby', error.id);
    const validate = () => {
      const valid = validTranslation(input.value, entry.content);
      error.textContent = valid ? '' : 'Source에 표시된 태그 표식을 빠짐없이 같은 순서로 입력하세요.';
      input.setAttribute('aria-invalid', String(!valid));
    };
    input.addEventListener('input', () => {
      file.drafts.set(entry, input.value);
      validate();
    });
    validate();
    target.append(input, error);
    row.append(location, source, target);
    return row;
  }));
  document.querySelector('#count').textContent = `${file.rows.length}개 번역 항목`;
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

function inlineContent(element, prefix) {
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
        if (node.nodeType === Node.ELEMENT_NODE && node.hasChildNodes()) {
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

function replaceBody(element, value, prefix) {
  if (!prefix) {
    element.textContent = value;
    return;
  }
  const { tokens } = inlineContent(element, prefix);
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
  const invalidIndex = file.rows.findIndex(entry => !validTranslation(file.drafts.get(entry), entry.content));
  if (invalidIndex !== -1) {
    segmentsView.rows[invalidIndex].querySelector('textarea').focus();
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
      replaceBody(element, value, entry.content.tokens.length ? entry.content.prefix : null);
    }
  }
  const content = '<?xml version="1.0" encoding="UTF-8"?>\n' + new XMLSerializer().serializeToString(edited);
  const verified = new DOMParser().parseFromString(content, 'application/xml');
  if (verified.getElementsByTagNameNS('http://www.mozilla.org/newlayout/xml/parsererror.xml', 'parsererror').length) {
    setStatus('수정한 내용에 XML에서 사용할 수 없는 문자가 있습니다.', true);
    return;
  }
  const url = URL.createObjectURL(new Blob([content], { type: 'application/xml;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = file.name.replace(/(?:\.xml)?$/i, '-translated.xml');
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  setStatus('번역 XML 사본을 다운로드했습니다.');
});

function setStatus(message, error = false) {
  status.textContent = message;
  status.classList.toggle('error', error);
}
