// ABOUT 화면에서 바로 고치기 (관리자로 로그인한 브라우저에서만)
import { getLang, getPath, setPath, esc, reveal } from './common.js';
import { GitHub, getAuth, prepareImage, uploadPath } from './gh.js';

const BLANK = {
  'about.career': () => ({ period: '', title: { ko: '', en: '' }, org: { ko: '', en: '' }, desc: { ko: '', en: '' } }),
  'about.body': () => ({ ko: '', en: '' }),
  'about.stats': () => ({ value: { ko: '', en: '' }, label: { ko: '', en: '' } }),
  'about.education': () => ({ period: '', title: { ko: '', en: '' }, org: { ko: '', en: '' } }),
  'about.certificates': () => ({ title: { ko: '', en: '' }, org: { ko: '', en: '' } }),
  'about.skills': () => ({ ko: '', en: '' }),
  'about.sideProjects': () => ({ title: { ko: '', en: '' }, desc: { ko: '', en: '' }, url: '' }),
};

export async function startInlineEdit({ site, index, render, main }) {
  const auth = getAuth();
  if (!auth) { location.href = 'admin.html'; return; }
  const gh = new GitHub(auth);
  const fab = document.querySelector('.edit-fab');
  if (fab) { fab.disabled = true; fab.textContent = '불러오는 중…'; }

  let remote;
  try {
    remote = await gh.readJSON('data/site.json');
    if (!remote) throw new Error('저장소에서 data/site.json 을 찾지 못했습니다');
  } catch (e) {
    alert(e.message);
    if (fab) { fab.disabled = false; fab.textContent = '편집'; }
    return;
  }
  if (fab) fab.remove();

  let work = remote.data;
  let sha = remote.sha;
  const uploads = new Map(); // 저장 전 새 사진: 경로 문자열 → { base64, previewUrl }
  const shown = new Map();   // 화면에 보여 줄 사진 미리보기
  let dirty = false;
  const lang = getLang();

  const bar = document.createElement('div');
  bar.className = 'edit-bar';
  bar.innerHTML = `<span class="msg">편집 중 (${lang.toUpperCase()}) — 점선 칸을 눌러 고치세요</span><span class="btns"><button type="button" data-act="cancel">변경 취소</button><button type="button" data-act="admin">어드민 폼 열기</button><button type="button" data-act="save" class="primary">저장</button></span>`;
  document.body.appendChild(bar);
  document.body.classList.add('editing');
  const msg = bar.querySelector('.msg');

  const markDirty = () => { dirty = true; msg.textContent = '저장하지 않은 변경이 있습니다'; };
  const onBeforeUnload = (e) => { if (dirty) { e.preventDefault(); e.returnValue = ''; } };
  window.addEventListener('beforeunload', onBeforeUnload);

  function paint() {
    main.innerHTML = render(work, index, true);
    main.querySelectorAll('.reveal').forEach(e => e.classList.add('in'));
    for (const [path, u] of shown) {
      const img = main.querySelector(`[data-img="${path}"] img`);
      if (img) img.src = u.previewUrl;
    }
    main.querySelectorAll('[data-edit]').forEach(el => {
      try { el.contentEditable = 'plaintext-only'; } catch (e) { el.contentEditable = 'true'; }
      if (el.contentEditable !== 'plaintext-only') el.contentEditable = 'true';
      el.spellcheck = false;
      el.setAttribute('role', 'textbox');
      el.setAttribute('aria-label', el.dataset.ph || '편집');
      el.addEventListener('input', () => {
        const path = el.dataset.edit;
        const text = el.innerText.replace(/\n{3,}/g, '\n\n').replace(/^\s+|\s+$/g, '');
        if (el.dataset.plain === '1') setPath(work, path, text);
        else {
          const cur = getPath(work, path);
          const obj = cur && typeof cur === 'object' ? cur : { ko: typeof cur === 'string' ? cur : '', en: '' };
          obj[lang] = text;
          setPath(work, path, obj);
        }
        markDirty();
      });
      el.addEventListener('paste', (e) => {
        e.preventDefault();
        document.execCommand('insertText', false, (e.clipboardData || window.clipboardData).getData('text/plain'));
      });
    });
    main.querySelectorAll('[data-del]').forEach(b => b.addEventListener('click', () => {
      const arr = getPath(work, b.dataset.del);
      if (!Array.isArray(arr)) return;
      if (!confirm('이 항목을 지울까요? 저장하기 전까지는 되돌릴 수 있습니다(변경 취소).')) return;
      arr.splice(Number(b.dataset.i), 1);
      markDirty(); paint();
    }));
    main.querySelectorAll('[data-add]').forEach(b => b.addEventListener('click', () => {
      const path = b.dataset.add;
      let arr = getPath(work, path);
      if (!Array.isArray(arr)) { arr = []; setPath(work, path, arr); }
      arr.push((BLANK[path] || (() => ({ ko: '', en: '' })))());
      markDirty(); paint();
      const eds = main.querySelectorAll(`[data-edit^="${path}.${arr.length - 1}"]`);
      if (eds[0]) eds[0].focus();
    }));
    main.querySelectorAll('[data-img]').forEach(b => b.addEventListener('click', () => {
      const inp = document.createElement('input');
      inp.type = 'file'; inp.accept = 'image/jpeg,image/png,image/webp';
      inp.onchange = async () => {
        const f = inp.files?.[0];
        if (!f) return;
        const img = await prepareImage(f);
        uploads.set(b.dataset.img, img); shown.set(b.dataset.img, img);
        markDirty(); paint();
      };
      inp.click();
    }));
  }
  paint();

  bar.addEventListener('click', async (e) => {
    const act = e.target.closest('button')?.dataset.act;
    if (!act) return;
    if (act === 'cancel') {
      if (dirty && !confirm('저장하지 않은 변경을 버릴까요?')) return;
      window.removeEventListener('beforeunload', onBeforeUnload);
      location.reload();
    }
    if (act === 'admin') {
      if (dirty && !confirm('저장하지 않은 변경은 사라집니다. 어드민으로 갈까요?')) return;
      window.removeEventListener('beforeunload', onBeforeUnload);
      location.href = 'admin.html#about';
    }
    if (act === 'save') {
      if (!dirty) { msg.textContent = '바뀐 내용이 없습니다'; return; }
      const btn = e.target.closest('button');
      btn.disabled = true; msg.textContent = '저장 중…';
      try {
        const files = [];
        for (const [path, img] of uploads) {
          const p = uploadPath('about', img);
          files.push({ path: p, base64: img.base64 });
          setPath(work, path, p);
        }
        files.push({ path: 'data/site.json', text: JSON.stringify(work, null, 2) + '\n' });
        const r = await gh.commit(files, 'ABOUT 화면에서 수정', { 'data/site.json': sha });
        sha = r.shas['data/site.json'];
        uploads.clear(); // 화면의 새 사진은 그대로 둠 (사이트 반영 전이라 새 경로는 아직 열리지 않음)
        dirty = false;
        msg.textContent = '저장했습니다. 1~2분 뒤 공개 사이트에 반영됩니다.';
      } catch (err) {
        msg.textContent = '저장하지 못했습니다';
        alert(err.message + (err.conflicts ? '\n\n변경 취소를 눌러 최신 내용을 다시 불러온 뒤 고쳐 주세요.' : ''));
      } finally { btn.disabled = false; }
    }
  });
}
