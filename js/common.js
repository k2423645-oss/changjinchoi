// 공통: 데이터 불러오기, 언어, 헤더·푸터, 작은 도우미들
export const DRAFT_KEY = 'pf_draft_v1';
export const AUTH_KEY = 'pf_gh_v1';
export const LANG_KEY = 'pf_lang';

const params = new URLSearchParams(location.search);
export const isPreview = params.get('preview') === '1';

let LANG = null;
export function getLang(site) {
  if (LANG) return LANG;
  let saved = null;
  try { saved = localStorage.getItem(LANG_KEY); } catch (e) {}
  LANG = saved || site?.meta?.defaultLang || 'ko';
  return LANG;
}
export function setLang(l) {
  LANG = l;
  try { localStorage.setItem(LANG_KEY, l); } catch (e) {}
  document.documentElement.lang = l;
}

// 한·영 값에서 현재 언어 글자를 꺼냄. 영문이 비어 있으면 한글을 보여 줌.
export function t(v) {
  if (v == null) return '';
  if (typeof v === 'string' || typeof v === 'number') return String(v);
  const l = LANG || 'ko';
  return (v[l] && String(v[l]).trim()) ? v[l] : (v.ko || v.en || '');
}
export function has(v) { return t(v).trim() !== ''; }

export function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
// 링크 주소: http(s), mailto, 상대 경로만 허용
export function safeUrl(u) {
  const s = String(u || '').trim();
  if (!s) return '';
  if (/^(https?:|mailto:)/i.test(s)) return s;
  if (/^[a-z][a-z0-9+.-]*:/i.test(s)) return '';
  return s;
}

async function getJSON(path) {
  const res = await fetch(path + '?v=' + Date.now(), { cache: 'no-store' });
  if (!res.ok) throw new Error(path + ' 를 불러오지 못했습니다 (' + res.status + ')');
  return res.json();
}

function readDraft() {
  if (!isPreview) return null;
  try { return JSON.parse(localStorage.getItem(DRAFT_KEY) || 'null'); } catch (e) { return null; }
}

// 사이트 데이터 읽기. 미리보기(?preview=1)면 어드민 초안을 먼저 씀.
export async function loadSite() {
  const d = readDraft();
  if (d?.site) return d.site;
  return getJSON('data/site.json');
}
export async function loadIndex() {
  const d = readDraft();
  if (d?.index) return d.index;
  return getJSON('data/projects/index.json');
}
export async function loadTemplate() {
  const d = readDraft();
  if (d?.template) return d.template;
  return getJSON('data/projects/_template.json');
}
export async function loadProject(id) {
  const d = readDraft();
  if (d?.projects?.[id]) return d.projects[id];
  if (!/^[a-z0-9][a-z0-9-]*$/.test(id)) throw new Error('잘못된 프로젝트 주소');
  return getJSON('data/projects/' + id + '.json');
}
export function visibleProjects(index) {
  return (index?.projects || []).filter(p => p.published || isPreview);
}

export function isAdmin() {
  try { return !!(localStorage.getItem(AUTH_KEY) || sessionStorage.getItem(AUTH_KEY)); } catch (e) { return false; }
}

export function applyTheme(site) {
  const a = site?.meta?.accent;
  if (a && /^#[0-9a-f]{3,8}$/i.test(a)) document.documentElement.style.setProperty('--accent', a);
}

export function setMeta(site, pageTitle) {
  const base = t(site.meta?.siteTitle) || t(site.profile?.name);
  document.title = pageTitle ? pageTitle + ' — ' + base : base;
  const desc = t(site.meta?.description);
  const set = (sel, attr, val) => { const m = document.querySelector(sel); if (m && val) m.setAttribute(attr, val); };
  set('meta[name="description"]', 'content', desc);
  set('meta[property="og:title"]', 'content', document.title);
  set('meta[property="og:description"]', 'content', desc);
}

export function renderHeader(site, active) {
  const h = document.getElementById('site-header');
  if (!h) return;
  const p = site.profile || {};
  const lang = getLang(site);
  const toggle = site.meta?.showLangToggle !== false
    ? `<span class="lang-toggle" role="group" aria-label="언어"><button type="button" data-lang="ko" aria-pressed="${lang === 'ko'}">KO</button><span aria-hidden="true">/</span><button type="button" data-lang="en" aria-pressed="${lang === 'en'}">EN</button></span>`
    : '';
  h.className = 'site-header';
  h.innerHTML = `
    <a class="logo" href="./" aria-label="${esc(t(p.name))} 홈"><img src="${esc(p.logo)}" alt="${esc(t(p.name))}"></a>
    <nav class="site-nav" aria-label="주요 메뉴">
      <a href="./" ${active === 'about' ? 'aria-current="page"' : ''}>ABOUT</a>
      <a href="work.html" ${active === 'work' ? 'aria-current="page"' : ''}>WORK</a>
      ${p.email ? `<a href="mailto:${esc(p.email)}">CONTACT</a>` : ''}
      ${toggle}
    </nav>`;
  h.querySelectorAll('[data-lang]').forEach(b => b.addEventListener('click', () => {
    setLang(b.dataset.lang);
    location.reload();
  }));
}

export function renderFooter(site) {
  const f = document.getElementById('site-footer');
  if (!f) return;
  const p = site.profile || {};
  const side = (site.about?.sideProjects || []).filter(s => /^https?:/i.test(s.url || ''));
  f.className = 'site-footer';
  f.innerHTML = `
    <div class="f-top">
      <a class="f-logo" href="./" aria-label="홈으로"><img src="${esc(p.logoWhite)}" alt="${esc(t(p.name))}"></a>
      <div class="f-cols">
        <div><p class="h">${getLang() === 'en' ? 'Contact' : '연락'}</p>${p.email ? `<a href="mailto:${esc(p.email)}">${esc(p.email)}</a><br>` : ''}${side.slice(0, 2).map(s => `<a href="${esc(safeUrl(s.url))}" target="_blank" rel="noopener">${esc(t(s.title))}</a><br>`).join('')}</div>
        <div><p class="h">${getLang() === 'en' ? 'Index' : '바로가기'}</p><a href="./">ABOUT</a><br><a href="work.html">WORK</a></div>
        <div><p class="h">${getLang() === 'en' ? 'Based in' : '기반'}</p><span>${esc(t(p.location))}</span></div>
      </div>
    </div>
    <p class="f-copy">© ${new Date().getFullYear()} ${esc((p.name?.en || 'Changjin Choi').toUpperCase())}</p>`;
}

export function previewBar() {
  if (!isPreview) return;
  const b = document.createElement('div');
  b.className = 'preview-bar';
  b.textContent = '미리보기 중 — 아직 저장되지 않은 초안입니다';
  document.body.prepend(b);
}

// 관리자로 로그인한 브라우저에만 '편집' 버튼 표시
export function adminButton(onClick, label = '편집') {
  if (!isAdmin() || isPreview) return null;
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'edit-fab';
  b.textContent = label;
  b.addEventListener('click', onClick);
  document.body.appendChild(b);
  return b;
}

export function reveal(root = document) {
  const els = root.querySelectorAll('.reveal');
  if (!('IntersectionObserver' in window)) { els.forEach(e => e.classList.add('in')); return; }
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px' });
  els.forEach(e => io.observe(e));
}

export function fail(err) {
  console.error(err);
  const m = document.querySelector('main');
  if (m) m.innerHTML = `<div class="wrap section"><p class="h-section">불러오지 못했습니다</p><p class="label">${esc(err.message || err)}</p></div>`;
}

// 경로 문자열("about.career.0.title")로 값 읽기/쓰기
export function getPath(obj, path) {
  return path.split('.').reduce((o, k) => (o == null ? o : o[k]), obj);
}
export function setPath(obj, path, val) {
  const ks = path.split('.');
  let o = obj;
  for (let i = 0; i < ks.length - 1; i++) {
    if (o[ks[i]] == null) o[ks[i]] = /^\d+$/.test(ks[i + 1]) ? [] : {};
    o = o[ks[i]];
  }
  o[ks[ks.length - 1]] = val;
}
