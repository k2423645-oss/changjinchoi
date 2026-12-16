// WORK 메인 (프로젝트 목록)
import { loadSite, loadIndex, getLang, t, esc, applyTheme, setMeta, renderHeader, renderFooter, previewBar, adminButton, reveal, fail, visibleProjects } from './common.js';

async function main() {
  try {
    const [site, index] = await Promise.all([loadSite(), loadIndex()]);
    getLang(site);
    document.documentElement.lang = getLang();
    applyTheme(site);
    setMeta(site, 'WORK');
    renderHeader(site, 'work');
    renderFooter(site);
    previewBar();

    const projects = visibleProjects(index);
    const cats = (site.work?.categories || []).map(c => ({ ...c, n: projects.filter(p => p.category === c.id).length })).filter(c => c.n > 0);
    const params = new URLSearchParams(location.search);
    let cat = params.get('cat') || 'all';
    if (cat !== 'all' && !cats.some(c => c.id === cat)) cat = 'all';

    const main = document.querySelector('main');
    main.innerHTML = `
      <section class="wrap work-head">
        <h1>${esc(t(site.work?.headline) || 'WORKS')}<span class="dot">.</span></h1>
        ${t(site.work?.intro) ? `<p>${esc(t(site.work.intro))}</p>` : ''}
      </section>
      <div class="wrap filters" role="group" aria-label="분야">
        <button type="button" data-cat="all">${getLang() === 'en' ? 'All' : '전체'}<sup>${projects.length}</sup></button>
        ${cats.map(c => `<button type="button" data-cat="${esc(c.id)}">${esc(t(c.label))}<sup>${c.n}</sup></button>`).join('')}
      </div>
      <section class="wrap work-list" aria-live="polite"></section>`;

    const list = main.querySelector('.work-list');
    const paint = () => {
      main.querySelectorAll('[data-cat]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.cat === cat)));
      const rows = projects.filter(p => cat === 'all' || p.category === cat);
      list.innerHTML = rows.length ? rows.map((p) => {
        const n = projects.indexOf(p) + 1;
        return `<a class="work-row reveal" href="project.html?id=${encodeURIComponent(p.id)}${location.search.includes('preview=1') ? '&preview=1' : ''}" data-cover="${esc(p.cover || '')}">
          <span class="num">${String(n).padStart(2, '0')}</span>
          <span><span class="t">${esc(t(p.title))} <span class="arrow" aria-hidden="true">→</span></span>${t(p.summary) ? `<span class="s">${esc(t(p.summary))}</span>` : ''}</span>
          <span class="tg">${esc((p.tags || []).map(t).filter(Boolean).join(' · '))}</span>
          <span class="y">${esc(p.year || '')}</span>
        </a>`;
      }).join('') : `<p class="empty">${getLang() === 'en' ? 'No projects yet.' : '아직 올린 프로젝트가 없습니다.'}</p>`;
      reveal(list);
    };
    paint();
    main.querySelectorAll('[data-cat]').forEach(b => b.addEventListener('click', () => {
      cat = b.dataset.cat;
      const u = new URL(location.href);
      if (cat === 'all') u.searchParams.delete('cat'); else u.searchParams.set('cat', cat);
      history.replaceState(null, '', u);
      paint();
    }));

    // 마우스를 올리면 커버 이미지가 커서를 따라다님 (커버가 있을 때만, 큰 화면에서만)
    const float = document.createElement('img');
    float.className = 'cover-float'; float.alt = '';
    document.body.appendChild(float);
    list.addEventListener('mousemove', (e) => {
      const row = e.target.closest('.work-row');
      if (!row || !row.dataset.cover) { float.classList.remove('on'); return; }
      if (!float.src.endsWith(row.dataset.cover)) float.src = row.dataset.cover;
      float.style.left = (e.clientX + 24) + 'px';
      float.style.top = (e.clientY - 100) + 'px';
      float.classList.add('on');
    });
    list.addEventListener('mouseleave', () => float.classList.remove('on'));

    adminButton(() => { location.href = 'admin.html#work'; }, '편집');
  } catch (e) { fail(e); }
}
main();
