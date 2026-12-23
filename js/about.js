// ABOUT (첫 화면)
import { loadSite, loadIndex, getLang, t, has, esc, safeUrl, applyTheme, setMeta, renderHeader, renderFooter, previewBar, adminButton, reveal, fail, visibleProjects } from './common.js';

let SITE = null, INDEX = null;
const CTA_DEFAULT = { ko: '함께 일해 볼까요?', en: 'Let’s work together' };

// 편집 가능한 글자 조각. edit=true면 data-edit 속성이 붙어 화면에서 바로 고칠 수 있음
function ed(path, value, { tag = 'span', cls = '', plain = false, ph = '' } = {}, edit) {
  const text = plain ? (value ?? '') : t(value);
  if (!edit) return `<${tag}${cls ? ` class="${cls}"` : ''}>${esc(text)}</${tag}>`;
  return `<${tag} class="${cls} ed" data-edit="${path}" data-plain="${plain ? 1 : 0}" data-ph="${esc(ph)}">${esc(plain ? text : (value?.[getLang()] ?? ''))}</${tag}>`;
}
const listBtns = (path, i, edit) => edit ? `<span class="ed-ctl"><button type="button" data-del="${path}" data-i="${i}" aria-label="삭제">삭제</button></span>` : '';
const addBtn = (path, label, edit) => edit ? `<button type="button" class="ed-add" data-add="${path}">+ ${label} 추가</button>` : '';

export function renderAbout(site, index, edit = false) {
  const p = site.profile || {}, a = site.about || {}, st = a.sectionTitles || {};
  const name = t(p.name);
  const career = a.career || [];
  const featured = visibleProjects(index).filter(x => x.featured).slice(0, 3);
  const showIf = (cond) => edit || cond;

  return `
  <section class="wrap hero">
    <h1>${ed('profile.name', p.name, {}, edit)}<span class="dot">.</span></h1>
    ${showIf(has(p.subtitle)) ? ed('profile.subtitle', p.subtitle, { tag: 'p', cls: 'subtitle', ph: '이름 아래 부제' }, edit) : ''}
  </section>

  <section class="wrap intro-grid">
    <div class="photo reveal">
      ${edit ? `<button type="button" class="ed-img" data-img="profile.photo" aria-label="프로필 사진 바꾸기"><img src="${esc(p.photo)}" alt="${esc(name)} 프로필 사진"><span>사진 바꾸기</span></button>`
             : `<img src="${esc(p.photo)}" alt="${esc(name)} 프로필 사진">`}
    </div>
    <div class="timeline">
      ${career.map((c, i) => `
        <div class="tl-item reveal">
          ${listBtns('about.career', i, edit)}
          ${ed(`about.career.${i}.period`, c.period, { tag: 'p', cls: 'period', plain: true, ph: '기간' }, edit)}
          ${ed(`about.career.${i}.title`, c.title, { tag: 'p', cls: 'title', ph: '직함 또는 이름' }, edit)}
          ${ed(`about.career.${i}.org`, c.org, { tag: 'p', cls: 'org', ph: '회사 · 팀' }, edit)}
          ${showIf(has(c.desc)) ? ed(`about.career.${i}.desc`, c.desc, { tag: 'p', cls: 'desc', ph: '한 줄 설명' }, edit) : ''}
        </div>`).join('')}
      ${addBtn('about.career', '경력', edit)}
      ${p.email || edit ? (edit
        ? `<p class="mail-link">${ed('profile.cta', p.cta, { ph: CTA_DEFAULT.ko }, edit)} ↗</p>`
        : `<a class="mail-link" href="mailto:${esc(p.email)}">${esc(t(p.cta) || CTA_DEFAULT[getLang()] || CTA_DEFAULT.ko)} <span aria-hidden="true">↗</span></a>`) : ''}
      <div class="mini-info reveal">
        <div>
          ${ed('about.sectionTitles.education', st.education, { tag: 'h2', cls: 'mini-h', ph: '학력·자격' }, edit)}
          ${(a.education || []).map((e, i) => `<div class="mini-item">${listBtns('about.education', i, edit)}${ed(`about.education.${i}.period`, e.period, { tag: 'p', cls: 'label', plain: true, ph: '기간' }, edit)}${ed(`about.education.${i}.title`, e.title, { tag: 'p', cls: 'title', ph: '학교·전공' }, edit)}${ed(`about.education.${i}.org`, e.org, { tag: 'p', cls: 'org', ph: '기관' }, edit)}</div>`).join('')}
          ${addBtn('about.education', '학력', edit)}
          ${(a.certificates || []).map((c, i) => `<div class="mini-item">${listBtns('about.certificates', i, edit)}${ed(`about.certificates.${i}.title`, c.title, { tag: 'p', cls: 'title', ph: '자격증' }, edit)}${showIf(has(c.org)) ? ed(`about.certificates.${i}.org`, c.org, { tag: 'p', cls: 'org', ph: '발급 기관' }, edit) : ''}</div>`).join('')}
          ${addBtn('about.certificates', '자격증', edit)}
        </div>
        <div>
          ${ed('about.sectionTitles.skills', st.skills, { tag: 'h2', cls: 'mini-h', ph: 'SKILLS' }, edit)}
          <div class="tags tags-sm">
            ${(a.skills || []).map((s, i) => `<span class="tag">${ed(`about.skills.${i}`, s, { ph: '역량' }, edit)}${edit ? `<button type="button" class="tag-x" data-del="about.skills" data-i="${i}" aria-label="삭제">×</button>` : ''}</span>`).join('')}
            ${addBtn('about.skills', '태그', edit)}
          </div>
        </div>
      </div>
    </div>
  </section>

  ${showIf(has(a.headline) || (a.body || []).some(has)) ? `
  <section class="wrap section ruled">
    ${showIf(has(st.intro)) ? ed('about.sectionTitles.intro', st.intro, { tag: 'h2', cls: 'h-section', ph: '소개 섹션 제목 (비우면 숨김)' }, edit) : ''}
    <div class="intro reveal">
      ${ed('about.headline', a.headline, { tag: 'p', cls: 'headline pre', ph: '소개 한 줄' }, edit)}
      <div class="body">
        ${(a.body || []).map((b, i) => `<div>${listBtns('about.body', i, edit)}${ed(`about.body.${i}`, b, { tag: 'p', ph: '본문 문단' }, edit)}</div>`).join('')}
        ${addBtn('about.body', '문단', edit)}
      </div>
    </div>
  </section>` : ''}

  ${showIf((a.stats || []).length) ? `
  <section class="stats reveal" aria-label="숫자로 본 경력">
    ${(a.stats || []).map((s, i) => `<div class="stat">${listBtns('about.stats', i, edit)}${ed(`about.stats.${i}.value`, s.value, { tag: 'p', cls: 'value', ph: '숫자' }, edit)}${ed(`about.stats.${i}.label`, s.label, { tag: 'p', cls: 'text', ph: '설명' }, edit)}</div>`).join('')}
  </section>
  ${edit ? `<div class="wrap">${addBtn('about.stats', '숫자', edit)}</div>` : ''}` : ''}



  ${!edit && featured.length ? `
  <section class="wrap section ruled reveal">
    <h2 class="h-section">${esc(t(st.featured) || 'SELECTED WORKS')}</h2>
    <div class="work-list" style="padding-bottom:0">
      ${featured.map((w, i) => `<a class="work-row" href="project.html?id=${encodeURIComponent(w.id)}"><span class="num">${String(i + 1).padStart(2, '0')}</span><span><span class="t">${esc(t(w.title))} <span class="arrow" aria-hidden="true">→</span></span><span class="s">${esc(t(w.summary))}</span></span><span class="tg">${esc((w.tags || []).map(t).filter(Boolean).join(' · '))}</span><span class="y">${esc(w.year)}</span></a>`).join('')}
    </div>
  </section>` : ''}

  ${showIf((a.sideProjects || []).length) ? `
  <section class="wrap section ruled reveal">
    ${ed('about.sectionTitles.sideProjects', st.sideProjects, { tag: 'h2', cls: 'h-section', ph: 'SIDE PROJECTS' }, edit)}
    <div class="side-list">
      ${(a.sideProjects || []).map((s, i) => {
        const url = safeUrl(s.url);
        const inner = `${ed(`about.sideProjects.${i}.title`, s.title, { tag: 'p', cls: 't', ph: '이름' }, edit)}${ed(`about.sideProjects.${i}.desc`, s.desc, { tag: 'p', cls: 'd', ph: '한 줄 설명' }, edit)}${edit ? ed(`about.sideProjects.${i}.url`, s.url, { tag: 'p', cls: 'd', plain: true, ph: '링크 주소 (https://…)' }, edit) : ''}`;
        return edit ? `<div class="side">${listBtns('about.sideProjects', i, edit)}${inner}</div>`
          : url ? `<a href="${esc(url)}" ${/^https?:/i.test(url) ? 'target="_blank" rel="noopener"' : ''}>${inner}</a>` : `<div class="side">${inner}</div>`;
      }).join('')}
      ${addBtn('about.sideProjects', '사이드 프로젝트', edit)}
    </div>
  </section>` : ''}
  `;
}

async function main() {
  try {
    [SITE, INDEX] = await Promise.all([loadSite(), loadIndex().catch(() => ({ projects: [] }))]);
    getLang(SITE);
    document.documentElement.lang = getLang();
    applyTheme(SITE);
    setMeta(SITE);
    renderHeader(SITE, 'about');
    renderFooter(SITE);
    previewBar();
    const main = document.querySelector('main');
    main.innerHTML = renderAbout(SITE, INDEX);
    reveal(main);
    adminButton(async () => {
      const m = await import('./inline-edit.js');
      m.startInlineEdit({ site: SITE, index: INDEX, render: renderAbout, main });
    });
  } catch (e) { fail(e); }
}
main();
