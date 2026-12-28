// 프로젝트 상세 (템플릿 하나로 모든 프로젝트를 그림)
import { loadSite, loadIndex, loadTemplate, loadProject, getLang, t, has, esc, safeUrl, applyTheme, setMeta, renderHeader, renderFooter, previewBar, adminButton, reveal, fail, visibleProjects, isPreview } from './common.js';


// 현장 기록에 보여 줄 최대 장수 (어드민 안내와 같은 값)
export const GALLERY_MAX = { landscape: 4, portrait: 8 };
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
  // 현장 기록: 가로 최대 4장(한 번에 2장), 세로 최대 8장(한 번에 4장)을 슬라이드로
  const gl = (p.gallery || []).filter(g => g.src && g.orientation !== 'portrait').slice(0, GALLERY_MAX.landscape);
  const gp = (p.gallery || []).filter(g => g.src && g.orientation === 'portrait').slice(0, GALLERY_MAX.portrait);
  const en0 = getLang() === 'en';
  const slider = (cls, items) => `<div class="slider ${cls}"><div class="track" tabindex="0" aria-label="${en0 ? 'Gallery' : '사진 슬라이드'}">${items.map(fig).join('')}</div><div class="sl-ctl" hidden><button type="button" class="sl-prev" aria-label="${en0 ? 'Previous' : '이전 사진'}">←</button><span class="sl-count"></span><button type="button" class="sl-next" aria-label="${en0 ? 'Next' : '다음 사진'}">→</button></div></div>`;
  const fig = (g) => `<figure><img src="${esc(g.src)}" alt="${esc(t(g.caption) || t(p.title))}" loading="lazy" data-zoom>${has(g.caption) ? `<figcaption>${esc(t(g.caption))}</figcaption>` : ''}</figure>`;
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
    <div class="results">${results.map((r, k) => `<div class="r"><p class="n">${String(k + 1).padStart(2, '0')}</p><p class="v">${esc(t(r.value))}</p><p class="l">${esc(t(r.label))}</p></div>`).join('')}</div>
  </section>` : ''}

  ${on('boundary') && has(p.boundary) ? `<section class="wrap p-sec reveal"><h2 class="k-label">${esc(title('boundary'))}</h2><p class="txt">${esc(t(p.boundary))}</p></section>` : ''}

  ${on('gallery') && (gl.length || gp.length) ? `
  <section class="wrap p-block reveal">
    <h2 class="k-label">${esc(title('gallery'))}</h2>
    ${gl.length ? slider('gallery-l', gl) : ''}
    ${gp.length ? slider('gallery-p', gp) : ''}
  </section>` : ''}

  ${on('links') && links.length ? `
  <section class="wrap p-block reveal">
    <h2 class="k-label">${esc(title('links'))}</h2>
    <div class="links">${links.map(l => `<a class="btn-pill" href="${esc(safeUrl(l.url))}" target="_blank" rel="noopener">${esc(t(l.label) || l.url)} ↗</a>`).join('')}</div>
  </section>` : ''}

  <nav class="wrap pn" aria-label="다른 프로젝트">
    ${prev ? `<a href="project.html?id=${encodeURIComponent(prev.id)}${pv}"><span class="small">← ${en ? 'Previous' : '이전 프로젝트'} ${String(i).padStart(2, '0')}</span><span class="big">${esc(t(prev.title))}</span></a>` : `<a href="work.html"><span class="small">←</span><span class="big">WORK</span></a>`}
    ${next ? `<a href="project.html?id=${encodeURIComponent(next.id)}${pv}" class="pn-next"><span class="small">${en ? 'Next' : '다음 프로젝트'} ${String(i + 2).padStart(2, '0')} →</span><span class="big">${esc(t(next.title))}</span></a>` : ''}
  </nav>`;
}

// 슬라이드: 화살표로 한 화면씩 넘기고, 휴대폰에서는 손가락으로 밀어 넘김
function sliders(main) {
  main.querySelectorAll('.slider').forEach(sl => {
    const track = sl.querySelector('.track'), ctl = sl.querySelector('.sl-ctl');
    const prev = sl.querySelector('.sl-prev'), next = sl.querySelector('.sl-next'), count = sl.querySelector('.sl-count');
    const n = track.children.length;
    const step = () => track.clientWidth + (parseFloat(getComputedStyle(track).columnGap) || 0);
    const per = () => Math.max(1, parseInt(getComputedStyle(sl).getPropertyValue('--per')) || 1);
    const update = () => {
      const pages = Math.ceil(n / per());
      ctl.hidden = pages <= 1;
      const page = Math.min(pages, Math.round(track.scrollLeft / step()) + 1);
      count.textContent = `${page} / ${pages}`;
      prev.disabled = track.scrollLeft <= 2;
      next.disabled = track.scrollLeft + track.clientWidth >= track.scrollWidth - 2;
    };
    prev.addEventListener('click', () => track.scrollBy({ left: -step(), behavior: 'smooth' }));
    next.addEventListener('click', () => track.scrollBy({ left: step(), behavior: 'smooth' }));
    track.addEventListener('keydown', (e) => { if (e.key === 'ArrowRight') { e.preventDefault(); next.click(); } if (e.key === 'ArrowLeft') { e.preventDefault(); prev.click(); } });
    let tm; track.addEventListener('scroll', () => { clearTimeout(tm); tm = setTimeout(update, 60); }, { passive: true });
    window.addEventListener('resize', update);
    update();
  });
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
    sliders(main);
    adminButton(() => { location.href = 'admin.html#project=' + encodeURIComponent(id); }, '이 프로젝트 편집');
  } catch (e) { fail(e); }
}
main();
