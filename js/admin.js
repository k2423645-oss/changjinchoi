// 어드민: GitHub 저장소의 내용 파일(JSON)과 이미지를 고치고, 커밋 한 번으로 저장
import { DRAFT_KEY } from './common.js';
import { GitHub, getAuth, saveAuth, clearAuth, guessRepo, prepareImage, uploadPath } from './gh.js';

// ───────── 작은 도우미 ─────────
const $ = (s, r = document) => r.querySelector(s);
function h(tag, attrs = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') e.className = v;
    else if (k === 'text') e.textContent = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'value') e.value = v;
    else if (k === 'checked') e.checked = !!v;
    else e.setAttribute(k, v === true ? '' : v);
  }
  for (const kid of kids.flat()) if (kid != null && kid !== false) e.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
  return e;
}
const json = (o) => JSON.stringify(o, null, 2) + '\n';
const clone = (o) => JSON.parse(JSON.stringify(o));
const I = () => ({ ko: '', en: '' });
const ID_RE = /^[a-z0-9][a-z0-9-]{0,60}$/;
const SECTION_KEYS = ['challenge', 'scope', 'responsibilities', 'solution', 'results', 'boundary', 'gallery', 'links'];

// ───────── 상태 ─────────
const S = {
  gh: null,
  site: null, siteOrig: '', siteSha: null,
  tpl: null, tplOrig: '', tplSha: null,
  indexOrig: '', indexSha: null,
  order: [],          // 프로젝트 키 순서
  projects: {},       // 키 → { data, orig(문자열|null=새 페이지), sha, fileId(저장소 파일 id|null), deleted }
  uploads: new Map(), // 저장 경로 → base64 (아직 저장 안 한 이미지)
  previews: new Map(),// 저장 경로 → 미리보기 URL
  orphans: [],
  route: 'basic',
};

// ───────── 상태 표시·초안 ─────────
let draftTimer = null;
function touch() {
  updateStatus();
  clearTimeout(draftTimer);
  draftTimer = setTimeout(saveDraft, 400);
}
function liveProjects() { return S.order.map(k => S.projects[k]).filter(p => p && !p.deleted); }
function buildIndex() {
  return {
    projects: liveProjects().map(({ data: p }) => ({
      id: p.id, published: !!p.published, featured: !!p.featured,
      title: p.title || I(), summary: p.summary || I(), category: p.category || '',
      year: p.year || '', tags: p.tags || [], cover: p.cover || '',
    })),
  };
}
function changes() {
  const out = [];
  if (json(S.site) !== S.siteOrig) out.push('사이트 정보');
  if (json(S.tpl) !== S.tplOrig) out.push('새 페이지 기본값');
  for (const k of Object.keys(S.projects)) {
    const P = S.projects[k];
    const id = P.data.id || '(주소 없음)';
    if (P.deleted) { if (P.fileId) out.push(id + ' 삭제'); continue; }
    if (P.orig === null) out.push(id + ' 추가');
    else if (json(P.data) !== P.orig) out.push(id + ' 수정');
  }
  if (!out.length && json(buildIndex()) !== S.indexOrig) out.push('WORK 순서');
  return out;
}
function updateStatus(text, cls) {
  const el = $('#status');
  if (text) { el.textContent = text; el.className = cls || 'muted'; return; }
  const c = changes();
  el.textContent = c.length ? `저장하지 않은 변경 ${c.length}건` : '모든 변경 저장됨';
  el.className = c.length ? 'dirty' : 'muted';
}
function withPreviews(obj) {
  let s = JSON.stringify(obj);
  for (const [path, url] of S.previews) s = s.split(JSON.stringify(path)).join(JSON.stringify(url));
  return JSON.parse(s);
}
function saveDraft() {
  const projects = {};
  for (const P of liveProjects()) if (P.data.id) projects[P.data.id] = P.data;
  const draft = { savedAt: new Date().toISOString(), repo: S.gh.cfg.owner + '/' + S.gh.cfg.repo, site: S.site, template: S.tpl, index: buildIndex(), projects };
  try {
    localStorage.setItem(DRAFT_KEY, JSON.stringify(changes().length ? withPreviews(draft) : draft));
    localStorage.setItem(DRAFT_KEY + '_raw', JSON.stringify(draft));
  } catch (e) { console.warn('초안 저장 실패', e); }
}
function clearDraft() { try { localStorage.removeItem(DRAFT_KEY); localStorage.removeItem(DRAFT_KEY + '_raw'); } catch (e) {} }

// ───────── 폼 부품 ─────────
function field(label, control, hint) {
  return h('div', { class: 'field' }, h('span', { class: 'lbl' }, label), control, hint ? h('span', { class: 'hint' }, hint) : null);
}
function textInput(obj, key, { ph, area, type } = {}) {
  const el = h(area ? 'textarea' : 'input', { type: area ? null : (type || 'text'), placeholder: ph || '', value: obj[key] ?? '' });
  el.addEventListener('input', () => { obj[key] = el.value; touch(); });
  return el;
}
function i18nInput(obj, key, { ph, area } = {}) {
  if (!obj[key] || typeof obj[key] !== 'object') obj[key] = { ko: typeof obj[key] === 'string' ? obj[key] : '', en: '' };
  const v = obj[key];
  const mk = (l) => {
    const el = h(area ? 'textarea' : 'input', { type: area ? null : 'text', placeholder: (typeof ph === 'object' ? ph?.[l] : (l === 'ko' ? ph : '')) || '', value: v[l] ?? '', 'aria-label': l === 'ko' ? '한글' : '영문' });
    el.addEventListener('input', () => { v[l] = el.value; touch(); });
    return h('div', { class: 'lang', 'data-l': l.toUpperCase() }, el);
  };
  return h('div', { class: 'i18n' }, mk('ko'), mk('en'));
}
function boolInput(obj, key, label) {
  const el = h('input', { type: 'checkbox', checked: !!obj[key] });
  el.addEventListener('change', () => { obj[key] = el.checked; touch(); rerender(); });
  return h('label', { class: 'check' }, el, label);
}
function selectInput(obj, key, options, { onchange } = {}) {
  const el = h('select', {}, ...options.map(o => h('option', { value: o.value, text: o.label })));
  el.value = obj[key] ?? '';
  el.addEventListener('change', () => { obj[key] = el.value; touch(); onchange?.(); });
  return el;
}
function imageInput(obj, key, folder) {
  const img = h('img', { alt: '' });
  const txt = h('input', { type: 'text', value: obj[key] || '', placeholder: 'assets/… 또는 비워 두기' });
  const paint = () => { const v = obj[key] || ''; img.src = S.previews.get(v) || v; img.style.visibility = v ? 'visible' : 'hidden'; txt.value = v; };
  txt.addEventListener('input', () => { obj[key] = txt.value.trim(); paint(); touch(); });
  const btn = h('button', { type: 'button', class: 'small', text: '이미지 올리기', onclick: () => {
    const inp = h('input', { type: 'file', accept: 'image/jpeg,image/png,image/webp' });
    inp.onchange = async () => {
      const f = inp.files?.[0]; if (!f) return;
      btn.disabled = true; btn.textContent = '줄이는 중…';
      try {
        const im = await prepareImage(f);
        const p = uploadPath(folder || 'misc', im);
        S.uploads.set(p, im.base64); S.previews.set(p, im.previewUrl);
        obj[key] = p; paint(); touch();
      } catch (e) { alert('이미지를 읽지 못했습니다: ' + e.message); }
      btn.disabled = false; btn.textContent = '이미지 올리기';
    };
    inp.click();
  } });
  const clr = h('button', { type: 'button', class: 'small', text: '비우기', onclick: () => { obj[key] = ''; paint(); touch(); } });
  paint();
  return h('div', { class: 'img-field' }, img, txt, btn, clr);
}
// 목록: 항목 추가·삭제·순서 이동
function listInput(obj, key, renderItem, blank, { addLabel = '항목', itemLabel } = {}) {
  if (!Array.isArray(obj[key])) obj[key] = [];
  const arr = obj[key];
  const wrap = h('div', { class: 'list' });
  const paint = () => {
    wrap.replaceChildren();
    arr.forEach((it, i) => {
      const move = (d) => { const j = i + d; if (j < 0 || j >= arr.length) return; [arr[i], arr[j]] = [arr[j], arr[i]]; touch(); paint(); };
      wrap.append(h('div', { class: 'item' },
        h('div', { class: 'bar' }, h('span', { class: 'n', text: (itemLabel || addLabel) + ' ' + (i + 1) }),
          h('span', { class: 'btns' },
            h('button', { type: 'button', class: 'small', 'aria-label': '위로', text: '↑', disabled: i === 0, onclick: () => move(-1) }),
            h('button', { type: 'button', class: 'small', 'aria-label': '아래로', text: '↓', disabled: i === arr.length - 1, onclick: () => move(1) }),
            h('button', { type: 'button', class: 'small danger', text: '삭제', onclick: () => { arr.splice(i, 1); touch(); paint(); } }))),
        renderItem(arr, i)));
    });
    wrap.append(h('button', { type: 'button', class: 'add', text: '+ ' + addLabel + ' 추가', onclick: () => { arr.push(blank()); touch(); paint(); } }));
  };
  paint();
  return wrap;
}
const i18nList = (obj, key, { area, ph, addLabel } = {}) =>
  listInput(obj, key, (arr, i) => i18nInput(arr, i, { area, ph }), I, { addLabel });
function card(title, desc, ...kids) {
  return h('section', { class: 'card group' }, h('div', { class: 'head' }, h('div', {}, h('h2', { text: title }), desc ? h('p', { class: 'muted', text: desc }) : null)), ...kids);
}

// ───────── 화면(탭)들 ─────────
function viewBasic() {
  const m = S.site.meta ||= {}, p = S.site.profile ||= {};
  return [
    card('사이트', '브라우저 탭 제목과 검색·공유 미리보기에 쓰이는 글입니다.',
      field('사이트 제목', i18nInput(m, 'siteTitle')),
      field('사이트 설명', i18nInput(m, 'description', { area: true }))),
    card('프로필', null,
      field('이름', i18nInput(p, 'name')),
      field('이름 아래 부제', i18nInput(p, 'subtitle'), '예: CONTENT · EVENTS · OPERATIONS'),
      field('공개 이메일', textInput(p, 'email', { type: 'email' }), 'CONTACT 메뉴와 푸터에 쓰입니다. 연락처는 이것 하나만 공개됩니다.'),
      field('기반 지역', i18nInput(p, 'location')),
      field('프로필 사진', imageInput(p, 'photo', 'about')),
      field('로고 (검정)', imageInput(p, 'logo', 'brand'), '헤더에 쓰입니다.'),
      field('로고 (흰색)', imageInput(p, 'logoWhite', 'brand'), '푸터(검정 바탕)에 쓰입니다.')),
  ];
}

function viewAbout() {
  const a = S.site.about ||= {};
  const st = a.sectionTitles ||= {};
  for (const k of ['intro', 'education', 'skills', 'sideProjects', 'featured']) st[k] ||= I();
  return [
    h('p', { class: 'notice' }, 'ABOUT은 사이트 화면에서 바로 고칠 수도 있습니다. 사이트를 열면 오른쪽 아래에 \'편집\' 버튼이 보입니다.'),
    card('섹션 제목', '비워 두면 그 섹션 제목이 나오지 않습니다(소개) 또는 기본 제목이 쓰입니다.',
      field('소개 섹션 제목', i18nInput(st, 'intro', { ph: '비워 두면 제목 없음' })),
      field('학력·자격', i18nInput(st, 'education')),
      field('SKILLS', i18nInput(st, 'skills')),
      field('SIDE PROJECTS', i18nInput(st, 'sideProjects')),
      field('대표 작업 (WORK에서 \'대표\'로 표시한 프로젝트)', i18nInput(st, 'featured'))),
    card('대표 작업 (SELECTED WORKS)', 'WORK에서 \'대표\'로 표시한 프로젝트가 WORK 목록 순서대로 나옵니다.',
      field('처음 보이는 개수', (() => {
        const el = h('input', { type: 'number', min: '1', max: '20', step: '1', value: a.featuredVisible ?? 5, placeholder: '5' });
        el.addEventListener('input', () => { const n = parseInt(el.value, 10); a.featuredVisible = Number.isFinite(n) && n > 0 ? Math.min(20, n) : 5; touch(); });
        return el;
      })(), '이 개수를 넘으면 PC에서는 목록 안에서 스크롤, 휴대폰에서는 \'더 보기\' 버튼으로 펼칩니다. 기본 5개.')),
    card('소개', null,
      field('소개 한 줄', i18nInput(a, 'headline', { area: true }), '줄바꿈은 화면에서도 줄바꿈으로 보입니다.'),
      field('본문 문단', i18nList(a, 'body', { area: true, addLabel: '문단' }))),
    card('숫자', '4개를 권장합니다.',
      listInput(a, 'stats', (arr, i) => h('div', { class: 'group' }, field('숫자', i18nInput(arr[i], 'value', { ph: '767만' })), field('설명', i18nInput(arr[i], 'label'))), () => ({ value: I(), label: I() }), { addLabel: '숫자' })),
    card('경력', '위에 있는 항목이 화면에서도 먼저 나옵니다.',
      listInput(a, 'career', (arr, i) => h('div', { class: 'group' },
        field('기간', textInput(arr[i], 'period', { ph: '2021.05 — 2026.06' })),
        field('직함 또는 이름', i18nInput(arr[i], 'title')),
        field('회사 · 팀', i18nInput(arr[i], 'org')),
        field('한 줄 설명', i18nInput(arr[i], 'desc', { area: true }))),
      () => ({ period: '', title: I(), org: I(), desc: I() }), { addLabel: '경력' })),
    card('학력·자격', null,
      listInput(a, 'education', (arr, i) => h('div', { class: 'group' }, field('기간', textInput(arr[i], 'period')), field('학교·전공', i18nInput(arr[i], 'title')), field('기관', i18nInput(arr[i], 'org'))), () => ({ period: '', title: I(), org: I() }), { addLabel: '학력' }),
      listInput(a, 'certificates', (arr, i) => h('div', { class: 'group' }, field('자격증', i18nInput(arr[i], 'title')), field('발급 기관', i18nInput(arr[i], 'org'))), () => ({ title: I(), org: I() }), { addLabel: '자격증' })),
    card('SKILLS', null, i18nList(a, 'skills', { addLabel: '태그' })),
    card('사이드 프로젝트', null,
      listInput(a, 'sideProjects', (arr, i) => h('div', { class: 'group' }, field('이름', i18nInput(arr[i], 'title')), field('한 줄 설명', i18nInput(arr[i], 'desc')), field('링크', textInput(arr[i], 'url', { ph: 'https://…' }))), () => ({ title: I(), desc: I(), url: '' }), { addLabel: '사이드 프로젝트' })),
  ];
}

function catOptions() {
  return [{ value: '', label: '— 분야 선택 —' }, ...(S.site.work?.categories || []).map(c => ({ value: c.id, label: c.label?.ko || c.id }))];
}

// 분야 고르기 + 그 자리에서 새 분야 만들기
function categoryField(p) {
  const wrap = h('div', { class: 'cat-field' });
  const paint = () => {
    wrap.replaceChildren();
    const sel = selectInput(p, 'category', catOptions());
    const box = h('div', { class: 'cat-new', hidden: true });
    const nameKo = h('input', { type: 'text', placeholder: '분야 이름 (예: 웹·브랜딩)' });
    const nameEn = h('input', { type: 'text', placeholder: '영문 이름 (선택, 예: Web & Branding)' });
    const idIn = h('input', { type: 'text', placeholder: '주소용 id (선택, 영문 소문자·숫자·하이픈 / 비우면 자동)' });
    const msg = h('p', { class: 'hint' });
    const add = () => {
      const ko = nameKo.value.trim();
      if (!ko) { msg.textContent = '분야 이름을 적어 주세요.'; nameKo.focus(); return; }
      const w = S.site.work ||= {};
      const cats = w.categories ||= [];
      if (cats.some(c => (c.label?.ko || '').trim() === ko)) { msg.textContent = '같은 이름의 분야가 이미 있습니다. 목록에서 골라 주세요.'; return; }
      let id = idIn.value.trim().toLowerCase();
      if (id && !ID_RE.test(id)) { msg.textContent = 'id는 영문 소문자·숫자·하이픈(-)만 쓸 수 있습니다.'; idIn.focus(); return; }
      if (!id) { let n = cats.length + 1; do { id = `cat-${n++}`; } while (cats.some(c => c.id === id)); }
      if (cats.some(c => c.id === id)) { msg.textContent = `id '${id}'는 이미 쓰이고 있습니다.`; idIn.focus(); return; }
      cats.push({ id, label: { ko, en: nameEn.value.trim() } });
      p.category = id;
      touch();
      paint();
    };
    box.append(nameKo, nameEn, idIn, msg,
      h('div', { class: 'cat-actions' },
        h('button', { type: 'button', class: 'small', text: '취소', onclick: () => { box.hidden = true; openBtn.hidden = false; } }),
        h('button', { type: 'button', class: 'small primary', text: '분야 추가', onclick: add })));
    [nameKo, nameEn, idIn].forEach(i => i.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); add(); } }));
    const openBtn = h('button', { type: 'button', class: 'small', text: '+ 새 분야', onclick: () => { box.hidden = false; openBtn.hidden = true; nameKo.focus(); } });
    wrap.append(h('div', { class: 'cat-row' }, sel, openBtn), box);
  };
  paint();
  return wrap;
}

function viewWork() {
  const w = S.site.work ||= {};
  const list = h('div', { class: 'plist' });
  const keys = S.order.filter(k => S.projects[k] && !S.projects[k].deleted);
  keys.forEach((k, i) => {
    const P = S.projects[k], p = P.data;
    const move = (d) => {
      const all = S.order; const a = all.indexOf(k); const target = keys[i + d]; if (!target) return;
      const b = all.indexOf(target); [all[a], all[b]] = [all[b], all[a]]; touch(); rerender();
    };
    const cat = (S.site.work?.categories || []).find(c => c.id === p.category)?.label?.ko || '분야 없음';
    list.append(h('div', { class: 'prow' },
      h('span', { class: 'n', text: String(i + 1).padStart(2, '0') }),
      h('div', {},
        h('div', { class: 't' }, p.title?.ko || '(제목 없음)',
          !p.published ? h('span', { class: 'badge draft', text: '초안' }) : null,
          p.featured ? h('span', { class: 'badge feat', text: '대표' }) : null,
          P.orig === null ? h('span', { class: 'badge new', text: '새 페이지' }) : null),
        h('div', { class: 'm', text: `${p.id || '(주소 없음)'} · ${cat} · ${p.year || '연도 없음'}` })),
      h('div', { class: 'btns' },
        h('button', { type: 'button', class: 'small', text: '↑', 'aria-label': '위로', disabled: i === 0, onclick: () => move(-1) }),
        h('button', { type: 'button', class: 'small', text: '↓', 'aria-label': '아래로', disabled: i === keys.length - 1, onclick: () => move(1) }),
        h('button', { type: 'button', class: 'small primary', text: '편집', onclick: () => go('project=' + k) }),
        h('button', { type: 'button', class: 'small', text: '복제', onclick: () => duplicate(k) }),
        h('button', { type: 'button', class: 'small danger', text: '삭제', onclick: () => removeProject(k) }))));
  });
  if (!keys.length) list.append(h('p', { class: 'muted', text: '아직 프로젝트가 없습니다. \'새 페이지\'로 첫 프로젝트를 추가하세요.' }));

  const orphanBox = S.orphans.length ? h('div', { class: 'notice' },
    `저장소에는 있지만 WORK 목록에 없는 파일이 ${S.orphans.length}개 있습니다: ${S.orphans.join(', ')} `,
    h('button', { type: 'button', class: 'small', text: '목록에 추가', onclick: addOrphans })) : null;

  return [
    card('프로젝트', '순서는 WORK 목록 순서이고, 번호(01, 02…)는 자동으로 붙습니다. \'초안\'은 사이트에 보이지 않습니다.',
      h('div', { class: 'head' }, h('span'), h('span', { class: 'btns' },
        h('button', { type: 'button', class: 'primary', text: '+ 새 페이지', onclick: newProject }),
        h('button', { type: 'button', text: '새 페이지 기본값 편집', onclick: () => go('template') }))),
      orphanBox, list),
    card('WORK 메인', null,
      field('제목', i18nInput(w, 'headline')),
      field('소개 문단', i18nInput(w, 'intro', { area: true }))),
    card('분야(필터 탭)', 'id는 영문 소문자로 적습니다. 프로젝트가 하나도 없는 분야는 필터에 나오지 않습니다.',
      listInput(w, 'categories', (arr, i) => h('div', { class: 'group' }, field('id', textInput(arr[i], 'id', { ph: 'event' })), field('이름', i18nInput(arr[i], 'label'))), () => ({ id: '', label: I() }), { addLabel: '분야' })),
  ];
}

function sectionBlock(p, key, label, body, { isTemplate }) {
  p.sectionsOff ||= [];
  p.sectionTitles ||= {};
  p.sectionTitles[key] ||= I();
  const off = p.sectionsOff.includes(key);
  const sw = h('input', { type: 'checkbox', checked: !off });
  const box = h('section', { class: 'sec' + (off ? ' off' : '') });
  sw.addEventListener('change', () => {
    p.sectionsOff = sw.checked ? p.sectionsOff.filter(x => x !== key) : [...new Set([...p.sectionsOff, key])];
    box.classList.toggle('off', !sw.checked); touch();
  });
  const def = S.tpl.sectionTitles?.[key] || I();
  const titleFields = isTemplate
    ? i18nInput(p.sectionTitles, key)
    : i18nInput(p.sectionTitles, key, { ph: { ko: '기본: ' + (def.ko || ''), en: 'Default: ' + (def.en || '') } });
  box.append(
    h('div', { class: 'sec-head' }, h('div', { class: 'ttl' }, h('h3', { text: label })), h('label', { class: 'switch' }, sw, '화면에 보이기')),
    h('div', { class: 'sec-body group' },
      field(isTemplate ? '기본 섹션 제목' : '섹션 제목', titleFields, isTemplate ? '새 페이지를 만들 때 이 제목이 기본으로 쓰입니다.' : '비워 두면 기본 제목이 나옵니다.'),
      body));
  return box;
}

function projectForm(p, { isTemplate = false, isNew = false, key } = {}) {
  p.meta ||= {};
  const folder = isTemplate ? 'misc' : (p.id || 'new');
  const out = [];
  if (!isTemplate) {
    const idInput = h('input', { type: 'text', value: p.id || '', placeholder: 'kbc-2025', disabled: !isNew });
    idInput.addEventListener('input', () => { p.id = idInput.value.trim().toLowerCase(); touch(); });
    out.push(card('카드 정보', 'WORK 목록 한 줄에 보이는 정보입니다.',
      field('주소용 id', idInput, isNew ? '영문 소문자·숫자·하이픈(-)만. 사이트 주소가 project.html?id=이 값 이 됩니다.' : '저장된 페이지의 주소는 바꿀 수 없습니다. 바꾸려면 복제해서 새 주소로 저장한 뒤 이전 것을 지우세요.'),
      h('div', { class: 'group' }, boolInput(p, 'published', '사이트에 게시 (끄면 초안)'), boolInput(p, 'featured', 'ABOUT의 대표 작업에 표시 (WORK 목록 순서대로 나옴)')),
      field('제목', i18nInput(p, 'title')),
      field('한 줄 요약', i18nInput(p, 'summary', { area: true }), '목록과 상세 상단에 보입니다. 60자 이내 권장.'),
      field('분야', categoryField(p), '목록에 맞는 분야가 없으면 \'+ 새 분야\'로 바로 만들 수 있습니다. 이름·순서는 WORK 탭의 \'분야(필터 탭)\'에서 고칩니다.'),
      field('연도', textInput(p, 'year', { ph: '2025 또는 2022 — 2026' })),
      field('역할 태그', i18nList(p, 'tags', { addLabel: '태그', ph: '행사 운영' }), '1~3개 권장. 목록 오른쪽에 보입니다.'),
      field('커버 이미지', imageInput(p, 'cover', folder), '상세 상단 대표 이미지이자, 목록에서 마우스를 올렸을 때 뜨는 이미지입니다.')));
  }
  out.push(card('상단 정보', '비워 둔 줄은 화면에 나오지 않습니다.',
    field('클라이언트', i18nInput(p.meta, 'client')),
    field('분야 (비우면 분야 탭 이름)', i18nInput(p.meta, 'industry')),
    field('기간', i18nInput(p.meta, 'period')),
    field('역할', i18nInput(p.meta, 'role')),
    field('기여도', i18nInput(p.meta, 'contribution')),
    field('플랫폼', i18nInput(p.meta, 'platform'))));
  out.push(card('핵심 문장', '프로젝트를 한 문장으로. 40자 안팎 권장. 비우면 나오지 않습니다.', i18nInput(p, 'statement', { area: true })));
  const opt = { isTemplate };
  out.push(h('h2', { text: '본문 섹션', style: 'margin-top:12px' }), h('p', { class: 'muted', text: '순서는 고정입니다. 쓰지 않는 섹션은 \'화면에 보이기\'를 끄세요. 내용이 비어 있어도 나오지 않습니다.' }));
  out.push(sectionBlock(p, 'challenge', '문제', field('내용', i18nInput(p, 'challenge', { area: true })), opt));
  out.push(sectionBlock(p, 'scope', '업무 범위', i18nList(p, 'scope', { addLabel: '범위' }), opt));
  out.push(sectionBlock(p, 'responsibilities', '내가 내린 판단', i18nList(p, 'responsibilities', { addLabel: '판단', area: true }), opt));
  out.push(sectionBlock(p, 'solution', '해결', field('내용', i18nInput(p, 'solution', { area: true })), opt));
  out.push(sectionBlock(p, 'results', '결과', listInput(p, 'results', (arr, i) => h('div', { class: 'group' }, field('숫자', i18nInput(arr[i], 'value', { ph: '150명' })), field('설명', i18nInput(arr[i], 'label'))), () => ({ value: I(), label: I() }), { addLabel: '결과' }), opt));
  out.push(sectionBlock(p, 'boundary', '맡지 않은 일', field('내용', i18nInput(p, 'boundary', { area: true })), opt));
  out.push(sectionBlock(p, 'gallery', '현장 기록 (사진)', h('div', { class: 'group' }, h('p', { class: 'notice' }, '가로 사진은 최대 4장(한 번에 2장), 세로 사진은 최대 8장(한 번에 4장)까지 슬라이드로 보입니다. 가로는 1920×1080, 세로는 1080×1920 비율로 올리면 잘리지 않습니다.'), listInput(p, 'gallery', (arr, i) => h('div', { class: 'group' },
    field('이미지', imageInput(arr[i], 'src', folder)),
    field('방향', selectInput(arr[i], 'orientation', [{ value: 'landscape', label: '가로 16:9 (한 번에 2장 · 최대 4장)' }, { value: 'portrait', label: '세로 9:16 · 쇼츠 캡처 (한 번에 4장 · 최대 8장)' }])),
    field('캡션', i18nInput(arr[i], 'caption'))), () => ({ src: '', orientation: 'landscape', caption: I() }), { addLabel: '사진' })), opt));
  out.push(sectionBlock(p, 'links', '링크', listInput(p, 'links', (arr, i) => h('div', { class: 'group' }, field('버튼 이름', i18nInput(arr[i], 'label', { ph: '대회 영상 보기' })), field('주소', textInput(arr[i], 'url', { ph: 'https://…' }))), () => ({ label: I(), url: '' }), { addLabel: '링크' }), opt));
  return out;
}

function viewProject(key) {
  const P = S.projects[key];
  if (!P || P.deleted) return [h('p', { text: '프로젝트를 찾을 수 없습니다.' }), h('button', { type: 'button', class: 'back', text: '← WORK', onclick: () => go('work') })];
  return [
    h('button', { type: 'button', class: 'back', text: '← 프로젝트 목록', onclick: () => go('work') }),
    h('h1', { text: P.data.title?.ko || '새 페이지' }),
    ...projectForm(P.data, { isNew: P.orig === null, key }),
    h('div', { class: 'head', style: 'display:flex;gap:8px;flex-wrap:wrap' },
      h('button', { type: 'button', text: '이 페이지 미리보기', onclick: () => preview('project.html?id=' + encodeURIComponent(P.data.id) + '&preview=1') }),
      h('button', { type: 'button', class: 'back', text: '← 프로젝트 목록', onclick: () => go('work') })),
  ];
}
function viewTemplate() {
  return [
    h('button', { type: 'button', class: 'back', text: '← 프로젝트 목록', onclick: () => go('work') }),
    h('h1', { text: '새 페이지 기본값' }),
    h('p', { class: 'muted', text: '\'새 페이지\'를 누르면 이 내용으로 시작합니다. 여기서 바꾼 기본 섹션 제목은 섹션 제목을 비워 둔 모든 페이지에 적용됩니다.' }),
    ...projectForm(S.tpl, { isTemplate: true }),
  ];
}

function viewDesign() {
  const m = S.site.meta ||= {};
  const color = h('input', { type: 'color', value: m.accent || '#F0501A' });
  const hex = h('input', { type: 'text', value: m.accent || '#F0501A', style: 'max-width:160px' });
  const sync = (v) => { if (/^#[0-9a-f]{6}$/i.test(v)) { m.accent = v; color.value = v; hex.value = v; touch(); } };
  color.addEventListener('input', () => sync(color.value));
  hex.addEventListener('input', () => sync(hex.value.trim()));
  return [
    card('강조색', '이름 끝 점, 선택된 메뉴 밑줄, 인용 막대에 쓰입니다. 미색 바탕에서 글자로 읽히려면 너무 밝지 않은 색이 좋습니다.',
      h('div', { style: 'display:flex;gap:12px;align-items:center' }, color, hex)),
    card('언어', null,
      boolInput(m, 'showLangToggle', '헤더에 KO / EN 전환 버튼 보이기'),
      field('기본 언어', selectInput(m, 'defaultLang', [{ value: 'ko', label: '한국어' }, { value: 'en', label: 'English' }]))),
  ];
}

function viewRaw() {
  const ta = h('textarea', { spellcheck: 'false', value: json(S.site) });
  const err = h('p', { class: 'error' });
  return [
    card('site.json 원본', '폼에 없는 값을 고칠 때만 쓰세요. \'적용\'을 눌러야 반영됩니다.',
      h('div', { class: 'raw' }, ta), err,
      h('button', { type: 'button', class: 'primary', text: '적용', onclick: () => {
        try { S.site = JSON.parse(ta.value); err.textContent = ''; touch(); updateStatus('적용했습니다. 저장을 눌러야 사이트에 반영됩니다.', 'ok'); }
        catch (e) { err.textContent = 'JSON 형식이 맞지 않습니다: ' + e.message; }
      } })),
  ];
}

// ───────── 프로젝트 추가·복제·삭제 ─────────
function newKey() { return 'new-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5); }
function newProject() {
  const d = clone(S.tpl);
  d.id = ''; d.published = false; d.featured = false;
  d.sectionTitles = Object.fromEntries(SECTION_KEYS.map(k => [k, I()]));
  const k = newKey();
  S.projects[k] = { data: d, orig: null, sha: null, fileId: null, deleted: false };
  S.order.push(k);
  touch(); go('project=' + k);
}
function duplicate(key) {
  const d = clone(S.projects[key].data);
  d.id = (d.id || 'project') + '-copy'; d.published = false;
  if (d.title?.ko) d.title.ko += ' (복제)';
  const k = newKey();
  S.projects[k] = { data: d, orig: null, sha: null, fileId: null, deleted: false };
  S.order.splice(S.order.indexOf(key) + 1, 0, k);
  touch(); go('project=' + k);
}
function removeProject(key) {
  const P = S.projects[key];
  if (!confirm(`'${P.data.title?.ko || P.data.id}' 페이지를 지울까요?\n저장을 누르기 전까지는 '저장소에서 다시 불러오기'로 되돌릴 수 있습니다.`)) return;
  if (P.orig === null) { delete S.projects[key]; S.order = S.order.filter(x => x !== key); }
  else P.deleted = true;
  touch(); rerender();
}
async function addOrphans() {
  for (const id of S.orphans) {
    const f = await S.gh.readJSON(`data/projects/${id}.json`);
    if (!f) continue;
    f.data.id = id;
    S.projects[id] = { data: f.data, orig: json(f.data), sha: f.sha, fileId: id, deleted: false };
    S.order.push(id);
  }
  S.orphans = [];
  touch(); rerender();
}

// ───────── 검사·저장 ─────────
function validate() {
  const errs = [];
  const ids = new Map();
  for (const P of liveProjects()) {
    const p = P.data, name = p.title?.ko || p.id || '(제목 없음)';
    if (!ID_RE.test(p.id || '')) errs.push(`${name}: 주소용 id는 영문 소문자·숫자·하이픈만 쓸 수 있습니다`);
    if (p.id && ids.has(p.id)) errs.push(`${name}: 주소용 id '${p.id}'가 다른 프로젝트와 겹칩니다`);
    ids.set(p.id, true);
    if (!p.title?.ko?.trim()) errs.push(`${p.id || '새 페이지'}: 제목(한글)이 비어 있습니다`);
    if (!p.category) errs.push(`${name}: 분야를 골라 주세요`);
    const gal = (p.gallery || []).filter(g => g.src);
    const nL = gal.filter(g => g.orientation !== 'portrait').length, nP = gal.length - nL;
    if (nL > 4) errs.push(`${name}: 현장 기록 가로 사진은 4장까지입니다 (지금 ${nL}장)`);
    if (nP > 8) errs.push(`${name}: 현장 기록 세로 사진은 8장까지입니다 (지금 ${nP}장)`);
    if (!String(p.year || '').trim()) errs.push(`${name}: 연도가 비어 있습니다`);
  }
  for (const c of S.site.work?.categories || []) if (!ID_RE.test(c.id || '')) errs.push(`분야 id '${c.id || ''}'는 영문 소문자·숫자·하이픈만 쓸 수 있습니다`);
  if (S.site.meta?.accent && !/^#[0-9a-f]{6}$/i.test(S.site.meta.accent)) errs.push('강조색은 #RRGGBB 형식이어야 합니다');
  return errs;
}
// 내용에 적힌 assets/uploads/ 이미지 중 저장소에 없고, 이번 저장에도 안 들어가는 것
async function missingUploads(allText) {
  const refs = [...new Set((allText.match(/"assets\/uploads\/[^"\\]+"/g) || []).map(x => JSON.parse(x)))];
  const dirs = new Map(), missing = [];
  for (const r of refs) {
    if (S.uploads.has(r)) continue;
    const d = r.slice(0, r.lastIndexOf('/'));
    if (!dirs.has(d)) dirs.set(d, new Set((await S.gh.listDir(d)).map(f => f.path)));
    if (!dirs.get(d).has(r)) missing.push(r);
  }
  return missing;
}

async function save() {
  const errs = validate();
  const box = $('#save-errors'); box?.remove();
  if (errs.length) {
    $('#panel').prepend(h('div', { id: 'save-errors', class: 'errors', role: 'alert' }, h('b', { text: '저장하기 전에 고칠 곳이 있습니다' }), h('ul', {}, ...errs.map(e => h('li', { text: e })))));
    window.scrollTo({ top: 0, behavior: 'smooth' });
    return;
  }
  const files = [], guards = {}, parts = [];
  const siteStr = json(S.site), tplStr = json(S.tpl), indexStr = json(buildIndex());
  let allText = siteStr + tplStr;
  if (siteStr !== S.siteOrig) { files.push({ path: 'data/site.json', text: siteStr }); guards['data/site.json'] = S.siteSha; parts.push('사이트 정보'); }
  if (tplStr !== S.tplOrig) { files.push({ path: 'data/projects/_template.json', text: tplStr }); guards['data/projects/_template.json'] = S.tplSha; parts.push('새 페이지 기본값'); }
  for (const P of Object.values(S.projects)) {
    if (P.deleted) {
      if (P.fileId) { const path = `data/projects/${P.fileId}.json`; files.push({ path, delete: true }); guards[path] = P.sha; parts.push(P.fileId + ' 삭제'); }
      continue;
    }
    const s = json(P.data); allText += s;
    const path = `data/projects/${P.data.id}.json`;
    if (P.orig === null) { files.push({ path, text: s }); guards[path] = null; parts.push(P.data.id + ' 추가'); }
    else if (s !== P.orig) { files.push({ path, text: s }); guards[path] = P.sha; parts.push(P.data.id + ' 수정'); }
  }
  if (indexStr !== S.indexOrig) { files.push({ path: 'data/projects/index.json', text: indexStr }); guards['data/projects/index.json'] = S.indexSha; if (!parts.length) parts.push('WORK 순서'); }
  for (const [path, b64] of S.uploads) if (allText.includes(JSON.stringify(path))) files.push({ path, base64: b64 });
  if (!files.length) { updateStatus('바뀐 내용이 없습니다'); return; }

  // 내용에 적힌 이미지가 저장소에도, 이번에 올릴 목록에도 없으면 저장하지 않음 (깨진 이미지 방지)
  updateStatus('이미지 확인 중…');
  let missing = [];
  try { missing = await missingUploads(allText); } catch (e) { console.warn('이미지 확인을 건너뜀', e); }
  if (missing.length) {
    updateStatus('저장하지 못했습니다', 'dirty');
    $('#panel').prepend(h('div', { id: 'save-errors', class: 'errors', role: 'alert' },
      h('b', { text: '저장소에 없는 이미지가 있어 저장하지 않았습니다' }),
      h('p', { text: '새로고침하거나 초안을 복원하면, 올리기만 하고 저장하지 않은 이미지는 사라집니다. 아래 이미지를 다시 올리거나 비운 뒤 저장해 주세요.' }),
      h('ul', {}, ...missing.map(m => h('li', { text: m })))));
    window.scrollTo({ top: 0, behavior: 'smooth' });
    return;
  }

  const btn = $('#btn-save'); btn.disabled = true;
  updateStatus('저장 중…');
  try {
    const r = await S.gh.commit(files, '어드민: ' + parts.join(', '), guards);
    S.siteOrig = siteStr; if ('data/site.json' in r.shas) S.siteSha = r.shas['data/site.json'];
    S.tplOrig = tplStr; if ('data/projects/_template.json' in r.shas) S.tplSha = r.shas['data/projects/_template.json'];
    S.indexOrig = indexStr; if ('data/projects/index.json' in r.shas) S.indexSha = r.shas['data/projects/index.json'];
    const curKey = S.route.startsWith('project=') ? decodeURIComponent(S.route.slice(8)) : null;
    const curId = curKey ? S.projects[curKey]?.data.id : null;
    const next = {};
    const order = [];
    for (const k of S.order) {
      const P = S.projects[k];
      if (!P || P.deleted) continue;
      const id = P.data.id;
      const path = `data/projects/${id}.json`;
      next[id] = { data: P.data, orig: json(P.data), sha: path in r.shas ? r.shas[path] : P.sha, fileId: id, deleted: false };
      order.push(id);
    }
    S.projects = next; S.order = order;
    S.uploads.clear();
    clearDraft();
    if (curKey && curId && curKey !== curId && S.projects[curId]) { history.replaceState(null, '', '#project=' + curId); S.route = 'project=' + curId; }
    else if (curKey && !S.projects[curKey]) { history.replaceState(null, '', '#work'); S.route = 'work'; }
    rerender();
    updateStatus('저장했습니다. 1~2분 뒤 사이트에 반영됩니다.', 'ok');
  } catch (e) {
    updateStatus('저장하지 못했습니다', 'dirty');
    alert(e.message + (e.conflicts ? '\n\n⋯ 메뉴의 \'저장소에서 다시 불러오기\'로 최신 내용을 받은 뒤 다시 고쳐 주세요. (지금 고친 내용은 사라집니다. 필요하면 먼저 \'전체 내용 내려받기\'로 보관하세요)' : ''));
  } finally { btn.disabled = false; }
}

function preview(url) {
  saveDraft();
  window.open(url, '_blank', 'noopener');
}

// ───────── 화면 전환 ─────────
function go(route) { location.hash = route; }
function rerender() {
  const r = S.route;
  const tab = r.startsWith('project=') || r === 'template' ? 'work' : r;
  document.querySelectorAll('[data-tab]').forEach(b => b.setAttribute('aria-selected', String(b.dataset.tab === tab)));
  const views = { basic: viewBasic, about: viewAbout, work: viewWork, design: viewDesign, raw: viewRaw, template: viewTemplate };
  const nodes = r.startsWith('project=') ? viewProject(decodeURIComponent(r.slice(8))) : (views[r] || viewBasic)();
  $('#panel').replaceChildren(...nodes);
}
window.addEventListener('hashchange', () => { S.route = location.hash.slice(1) || 'basic'; if (!S.site) return; rerender(); window.scrollTo(0, 0); });

// ───────── 불러오기·로그인 ─────────
async function loadAll() {
  const gh = S.gh;
  const [site, tpl, index] = await Promise.all([gh.readJSON('data/site.json'), gh.readJSON('data/projects/_template.json'), gh.readJSON('data/projects/index.json')]);
  if (!site) throw new Error('저장소에서 data/site.json 을 찾지 못했습니다. 사이트 파일을 먼저 저장소에 올렸는지 확인해 주세요.');
  S.site = site.data; S.siteOrig = json(site.data); S.siteSha = site.sha;
  S.tpl = tpl?.data || { sectionTitles: {} }; S.tplOrig = tpl ? json(tpl.data) : ''; S.tplSha = tpl?.sha || null;
  const idx = index?.data || { projects: [] };
  S.indexOrig = index ? json(idx) : ''; S.indexSha = index?.sha || null;
  S.projects = {}; S.order = [];
  const files = await Promise.all((idx.projects || []).map(e => gh.readJSON(`data/projects/${e.id}.json`).then(f => ({ e, f }))));
  const missing = [];
  for (const { e, f } of files) {
    if (!f) { missing.push(e.id); continue; }
    f.data.id = e.id;
    S.projects[e.id] = { data: f.data, orig: json(f.data), sha: f.sha, fileId: e.id, deleted: false };
    S.order.push(e.id);
  }
  const dir = await gh.listDir('data/projects');
  S.orphans = dir.map(x => x.name).filter(n => n.endsWith('.json') && n !== 'index.json' && n !== '_template.json').map(n => n.slice(0, -5)).filter(id => !S.projects[id]);
  S.uploads.clear();
  if (missing.length) alert('WORK 목록에는 있지만 파일이 없는 프로젝트가 있어 목록에서 뺐습니다: ' + missing.join(', ') + '\n저장하면 목록이 정리됩니다.');
  offerDraftRestore();
}
function offerDraftRestore() {
  let d = null;
  try { d = JSON.parse(localStorage.getItem(DRAFT_KEY + '_raw') || 'null'); } catch (e) {}
  if (!d || d.repo !== S.gh.cfg.owner + '/' + S.gh.cfg.repo) return;
  const differs = json(d.site) !== S.siteOrig || json(d.template) !== S.tplOrig || json(d.index) !== S.indexOrig ||
    Object.entries(d.projects || {}).some(([id, p]) => !S.projects[id] || json(p) !== S.projects[id].orig);
  if (!differs) { clearDraft(); return; }
  const when = new Date(d.savedAt).toLocaleString('ko-KR');
  if (!confirm(`저장하지 않은 초안이 있습니다 (${when}).\n이어서 편집할까요?\n\n취소를 누르면 초안을 버리고 저장소 내용으로 시작합니다.\n(초안에서 올린 이미지는 다시 올려야 합니다)`)) { clearDraft(); return; }
  S.site = d.site; S.tpl = d.template || S.tpl;
  const order = [];
  for (const e of d.index?.projects || []) {
    const data = d.projects?.[e.id]; if (!data) continue;
    if (S.projects[e.id]) S.projects[e.id].data = data;
    else { S.projects[e.id] = { data, orig: null, sha: null, fileId: null, deleted: false }; }
    order.push(e.id);
  }
  for (const k of S.order) if (!order.includes(k)) S.projects[k].deleted = true;
  S.order = [...order, ...S.order.filter(k => !order.includes(k))];
}

async function start() {
  $('#loading').hidden = false; $('#login').hidden = true; $('#main').hidden = true;
  try {
    await S.gh.checkAccess();
    await loadAll();
  } catch (e) {
    $('#loading').hidden = true;
    if (e.status === 401 || /토큰/.test(e.message)) clearAuth();
    showLogin(e.message);
    return;
  }
  $('#repo-label').textContent = `${S.gh.cfg.owner}/${S.gh.cfg.repo} · ${S.gh.cfg.branch}`;
  $('#loading').hidden = true; $('#main').hidden = false;
  S.route = location.hash.slice(1) || 'basic';
  rerender(); updateStatus();
}

function showLogin(msg) {
  $('#loading').hidden = true; $('#main').hidden = true; $('#login').hidden = false;
  const f = $('#login-form');
  const g = guessRepo(), a = getAuth();
  f.owner.value = a?.owner || g.owner || '';
  f.repo.value = a?.repo || g.repo || '';
  f.branch.value = a?.branch || 'main';
  $('#login-error').textContent = msg || '';
}

$('#login-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = e.target;
  const cfg = { owner: f.owner.value.trim(), repo: f.repo.value.trim(), branch: f.branch.value.trim() || 'main', token: f.token.value.trim() };
  const btn = f.querySelector('button[type=submit]'); btn.disabled = true; $('#login-error').textContent = '';
  try {
    const gh = new GitHub(cfg);
    await gh.checkAccess();
    saveAuth(gh.cfg, f.remember.checked);
    S.gh = gh;
    f.token.value = '';
    await start();
  } catch (err) { $('#login-error').textContent = err.message; }
  btn.disabled = false;
});

document.querySelectorAll('[data-tab]').forEach(b => b.addEventListener('click', () => go(b.dataset.tab)));
$('#btn-save').addEventListener('click', save);
$('#btn-preview').addEventListener('click', () => {
  const r = S.route;
  if (r.startsWith('project=')) { const P = S.projects[decodeURIComponent(r.slice(8))]; if (P?.data.id) return preview('project.html?id=' + encodeURIComponent(P.data.id) + '&preview=1'); }
  preview(r === 'work' || r === 'template' ? 'work.html?preview=1' : './?preview=1');
});
$('#btn-more').addEventListener('click', () => { $('#more-menu').hidden = !$('#more-menu').hidden; });
document.addEventListener('click', (e) => { if (!e.target.closest('.actions')) $('#more-menu').hidden = true; });
$('#more-menu').addEventListener('click', async (e) => {
  const act = e.target.closest('button')?.dataset.more; if (!act) return;
  $('#more-menu').hidden = true;
  if (act === 'export') {
    const projects = {}; for (const P of liveProjects()) projects[P.data.id] = P.data;
    const blob = new Blob([JSON.stringify({ site: S.site, template: S.tpl, index: buildIndex(), projects }, null, 2)], { type: 'application/json' });
    const a = h('a', { href: URL.createObjectURL(blob), download: `portfolio-backup-${new Date().toISOString().slice(0, 10)}.json` });
    document.body.append(a); a.click(); a.remove();
  }
  if (act === 'reload') {
    if (changes().length && !confirm('저장하지 않은 변경이 사라집니다. 다시 불러올까요?')) return;
    clearDraft(); await start();
  }
  if (act === 'logout') {
    if (changes().length && !confirm('저장하지 않은 변경이 있습니다. 로그아웃할까요? (초안은 이 브라우저에 남습니다)')) return;
    clearAuth(); location.hash = ''; location.reload();
  }
});
window.addEventListener('beforeunload', (e) => { if (S.site && changes().length) { saveDraft(); e.preventDefault(); e.returnValue = ''; } });

// 시작
const auth = getAuth();
if (auth?.token) { S.gh = new GitHub(auth); start(); } else showLogin();
