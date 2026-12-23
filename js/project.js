// 프로젝트 상세 (템플릿 하나로 모든 프로젝트를 그림)
import { loadSite, loadIndex, loadTemplate, loadProject, getLang, t, has, esc, safeUrl, applyTheme, setMeta, renderHeader, renderFooter, previewBar, adminButton, reveal, fail, visibleProjects, isPreview } from './common.js';

export function renderProject(p, tpl, site, index) {
  const off = new Set(p.sectionsOff || []);
  const on = (k) => !off.has(k);
  const title = (k) => t(p.sectionTitles?.[k]) || t(tpl?.sectionTitles?.[k]) || k;
  const cats = site.work?.categories || [];
  const catLabel = t(cats.find(c => c.id === p.category)?.label);
  const en = getLang() === 'en';
  const metaLabels = en
    ? { client: 'Client', industry: 'Field', period: 'Period', role: 'Role', contribution: 'Contribution', platform: 'Platform' }
    : { client: '클라이언트', industry: '분야', period: '기간', role: '역할', contribution: '기여도', platform: '플랫폼' };
  const meta = p.meta || {};
  if (!has(meta.industry) && catLabel) meta.industry = { ko: catLabel, en: catLabel };
  const metaRows = Object.keys(metaLabels).filter(k => has(meta[k]))
    .map(k => `<div class="meta-row"><span class="k">${metaLabels[k]}</span><span>${esc(t(meta[k]))}</span></div>`).join('');

  const list = (arr) => (arr || []).filter(has).map(x => `<p class="li">${esc(t(x))}</p>`).join('');
  const results = (p.results || []).filter(r => has(r.value) || has(r.label));
  const gl = (p.gallery || []).filter(g => g.src && g.orientation !== 'portrait');
  const gp = (p.gallery || []).filter(g => g.src && g.orientation === 'portrait');
  // 영상 링크가 있는 사진은 누르면 새 탭에서 영상이 열리고, 없으면 크게 보기
  const media = (g) => {
    const url = safeUrl(g.video);
    const link = /^https?:/i.test(url);
    const img = `<img src="${esc(g.src)}" alt="${esc((t(g.caption) || t(p.title)) + (link ? (en ? ' — watch video' : ' — 영상 보기') : ''))}" loading="lazy"${link ? '' : ' data-zoom'}>`;
    return link ? `<a class="g-link" href="${esc(url)}" target="_blank" rel="noopener">${img}</a>` : img;
  };
  const fig = (g) => `<figure>${media(g)}${has(g.caption) ? `<figcaption>${esc(t(g.caption))}</figcaption>` : ''}</figure>`;
  const links = (p.links || []).filter(l => safeUrl(l.url));

  const vis = visibleProjects(index);
  const i = vis.findIndex(x => x.id === p.id);
  const prev = i > 0 ? vis[i - 1] : null;
  const next = i >= 0 && i < vis.length - 1 ? vis[i + 1] : null;
  const pv = isPreview ? '&preview=1' : '';

  return `
  <section class="wrap p-top">
    <div class="left">
      <a class="label" href="work.html${isPreview ? '?preview=1' : ''}">← ${en ? 'WORK' : 'WORK 목록'}</a>
      <h1>${esc(t(p.title))}</h1>
      ${has(p.summary) ? `<p class="summary">${esc(t(p.summary))}</p>` : ''}
      ${metaRows ? `<div class="meta">${metaRows}</div>` : ''}
    </div>
    <div class="hero-img">${p.cover ? `<img src="${esc(p.cover)}" alt="${esc(t(p.title))} 대표 이미지">` : `<div class="ph" aria-hidden="true"></div>`}</div>
  </section>

  ${has(p.statement) ? `<section class="wrap statement ruled reveal"><p>${esc(t(p.statement))}</p></section>` : ''}

  ${on('challenge') && has(p.challenge) ? `<section class="wrap p-sec reveal"><h2 class="k-label">${esc(title('challenge'))}</h2><p class="txt">${esc(t(p.challenge))}</p></section>` : ''}

  ${(on('scope') && (p.scope || []).some(has)) || (on('responsibilities') && (p.responsibilities || []).some(has)) ? `
  <section class="wrap p-cols reveal">
    ${on('scope') && (p.scope || []).some(has) ? `<div><h2 class="k-label">${esc(title('scope'))}</h2>${list(p.scope)}</div>` : ''}
    ${on('responsibilities') && (p.responsibilities || []).some(has) ? `<div><h2 class="k-label">${esc(title('responsibilities'))}</h2>${list(p.responsibilities)}</div>` : ''}
  </section>` : ''}

  ${on('solution') && has(p.solution) ? `<section class="wrap p-sec reveal"><h2 class="k-label">${esc(title('solution'))}</h2><p class="txt">${esc(t(p.solution))}</p></section>` : ''}

  ${on('results') && results.length ? `
  <section class="wrap p-block reveal">
    <h2 class="k-label">${esc(title('results'))}</h2>
    <div class="results">${results.map((r, k) => `<div class="r"><p class="n">${String(k + 1).padStart(2, '0')}</p><p class="v${t(r.value).trim().length > 7 ? ' long' : ''}">${esc(t(r.value))}</p><p class="l">${esc(t(r.label))}</p></div>`).join('')}</div>
  </section>` : ''}

  ${on('boundary') && has(p.boundary) ? `<section class="wrap p-sec reveal"><h2 class="k-label">${esc(title('boundary'))}</h2><p class="txt">${esc(t(p.boundary))}</p></section>` : ''}

  ${on('gallery') && (gl.length || gp.length) ? `
  <section class="wrap p-block reveal">
    <h2 class="k-label">${esc(title('gallery'))}</h2>
    ${gl.length ? `<div class="gallery-l">${gl.map(fig).join('')}</div>` : ''}
    ${gp.length ? `<div class="gallery-p">${gp.map(fig).join('')}</div>` : ''}
  </section>` : ''}

  ${on('links') && links.length ? `
  <section class="wrap p-block reveal">
    <h2 class="k-label">${esc(title('links'))}</h2>
    <div class="links">${links.map(l => `<a class="btn-pill" href="${esc(safeUrl(l.url))}" target="_blank" rel="noopener">${esc(t(l.label) || l.url)} ↗</a>`).join('')}</div>
  </section>` : ''}

  <nav class="wrap pn" aria-label="다른 프로젝트">
    ${prev ? `<a href="project.html?id=${encodeURIComponent(prev.id)}${pv}"><span class="small">← ${en ? 'Previous' : '이전 프로젝트'} ${String(i).padStart(2, '0')}</span><span class="big">${esc(t(prev.title))}</span></a>` : `<a href="work.html"><span class="small">←</span><span class="big">WORK</span></a>`}
    ${next ? `<a href="project.html?id=${encodeURIComponent(next.id)}${pv}" style="text-align:right"><span class="small">${en ? 'Next' : '다음 프로젝트'} ${String(i + 2).padStart(2, '0')} →</span><span class="big">${esc(t(next.title))}</span></a>` : ''}
  </nav>`;
}

function lightbox(main) {
  main.addEventListener('click', (e) => {
    const img = e.target.closest('[data-zoom]');
    if (!img) return;
    const box = document.createElement('div');
    box.className = 'lightbox';
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-label', '크게 보기');
    box.innerHTML = `<img src="${esc(img.src)}" alt="${esc(img.alt)}"><button type="button" aria-label="닫기">×</button>`;
    const close = () => { box.remove(); document.removeEventListener('keydown', onKey); };
    const onKey = (ev) => { if (ev.key === 'Escape') close(); };
    box.addEventListener('click', close);
    document.addEventListener('keydown', onKey);
    document.body.appendChild(box);
    box.querySelector('button').focus();
  });
}

async function main() {
  try {
    const id = new URLSearchParams(location.search).get('id') || '';
    const FALLBACK_TPL = { sectionTitles: { challenge: { ko: '문제', en: 'Challenge' }, scope: { ko: '업무 범위', en: 'Scope' }, responsibilities: { ko: '내가 내린 판단', en: 'Key decisions' }, solution: { ko: '해결', en: 'Solution' }, results: { ko: '결과', en: 'Results' }, boundary: { ko: '맡지 않은 일', en: 'Not my part' }, gallery: { ko: '현장 기록', en: 'Gallery' }, links: { ko: '링크', en: 'Links' } } };
    // 기본값 파일(_template.json)을 못 읽어도 페이지는 기본 섹션 제목으로 그림 (.nojekyll 누락 대비)
    const [site, index, tpl] = await Promise.all([loadSite(), loadIndex(), loadTemplate().catch((e) => { console.warn(e); return FALLBACK_TPL; })]);
    getLang(site);
    document.documentElement.lang = getLang();
    applyTheme(site);
    renderHeader(site, 'work');
    renderFooter(site);
    previewBar();
    const entry = (index.projects || []).find(x => x.id === id);
    if (!entry || (!entry.published && !isPreview)) {
      setMeta(site, 'WORK');
      document.querySelector('main').innerHTML = `<section class="wrap section"><p class="h-section">${getLang() === 'en' ? 'Project not found' : '찾을 수 없는 프로젝트입니다'}</p><a class="label" href="work.html">← WORK</a></section>`;
      return;
    }
    const p = await loadProject(id);
    setMeta(site, t(p.title));
    const main = document.querySelector('main');
    main.innerHTML = renderProject(p, tpl, site, index);
    reveal(main);
    lightbox(main);
    adminButton(() => { location.href = 'admin.html#project=' + encodeURIComponent(id); }, '이 프로젝트 편집');
  } catch (e) { fail(e); }
}
main();
