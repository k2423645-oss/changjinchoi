// GitHub 저장소에 직접 읽고 쓰는 도구 (어드민·화면 편집 공용)
import { AUTH_KEY } from './common.js';

const API = 'https://api.github.com';

export function guessRepo() {
  const host = location.hostname;
  const m = host.match(/^([a-z0-9-]+)\.github\.io$/i);
  if (!m) return { owner: '', repo: '' };
  const owner = m[1];
  const seg = location.pathname.split('/').filter(Boolean)[0];
  const isFile = seg && /\.html?$/i.test(seg);
  return { owner, repo: seg && !isFile ? seg : owner + '.github.io' };
}

export function getAuth() {
  try {
    const raw = sessionStorage.getItem(AUTH_KEY) || localStorage.getItem(AUTH_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch (e) { return null; }
}
export function saveAuth(cfg, remember) {
  const s = JSON.stringify(cfg);
  try {
    localStorage.removeItem(AUTH_KEY); sessionStorage.removeItem(AUTH_KEY);
    (remember ? localStorage : sessionStorage).setItem(AUTH_KEY, s);
  } catch (e) {}
}
export function clearAuth() {
  try { localStorage.removeItem(AUTH_KEY); sessionStorage.removeItem(AUTH_KEY); } catch (e) {}
}

export function b64encodeText(str) {
  const bytes = new TextEncoder().encode(str);
  return b64encodeBytes(bytes);
}
export function b64encodeBytes(bytes) {
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}
export function b64decodeText(b64) {
  const bin = atob(b64.replace(/\n/g, ''));
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}

export class GitHub {
  constructor(cfg) { this.cfg = cfg; }
  get base() { return `${API}/repos/${encodeURIComponent(this.cfg.owner)}/${encodeURIComponent(this.cfg.repo)}`; }

  async req(path, opts = {}) {
    const res = await fetch(path.startsWith('http') ? path : this.base + path, {
      ...opts,
      headers: {
        Accept: 'application/vnd.github+json',
        Authorization: 'Bearer ' + this.cfg.token,
        'X-GitHub-Api-Version': '2022-11-28',
        ...(opts.body ? { 'Content-Type': 'application/json' } : {}),
      },
      cache: 'no-store',
    });
    if (res.status === 404) return null;
    const data = res.status === 204 ? null : await res.json().catch(() => null);
    if (!res.ok) {
      const err = new Error(this.explain(res.status, data));
      err.status = res.status;
      throw err;
    }
    return data;
  }
  explain(status, data) {
    if (status === 401) return '토큰이 맞지 않거나 만료됐습니다. 새 토큰으로 다시 로그인해 주세요.';
    if (status === 403) return '이 토큰에 저장소 쓰기 권한이 없습니다. 토큰의 Contents 권한을 Read and write로 설정해 주세요.';
    if (status === 409 || status === 422) return '다른 곳에서 먼저 바뀐 내용이 있습니다. 다시 불러온 뒤 저장해 주세요.';
    return (data && data.message) || ('GitHub 오류 ' + status);
  }

  async checkAccess() {
    const r = await this.req('');
    if (!r) throw new Error('저장소를 찾지 못했습니다. 사용자명과 저장소 이름을 확인해 주세요.');
    if (!r.permissions?.push) throw new Error('이 토큰으로는 저장소에 쓸 수 없습니다. 토큰 권한을 확인해 주세요.');
    if (!this.cfg.branch) this.cfg.branch = r.default_branch || 'main';
    return r;
  }

  async readFile(path) {
    const r = await this.req(`/contents/${path.split('/').map(encodeURIComponent).join('/')}?ref=${encodeURIComponent(this.cfg.branch)}`);
    if (!r) return null;
    if (Array.isArray(r)) throw new Error(path + ' 는 폴더입니다');
    let text;
    if (r.content) text = b64decodeText(r.content);
    else {
      const blob = await this.req(`/git/blobs/${r.sha}`);
      text = b64decodeText(blob.content);
    }
    return { sha: r.sha, text };
  }
  async readJSON(path) {
    const f = await this.readFile(path);
    return f ? { sha: f.sha, data: JSON.parse(f.text) } : null;
  }
  async listDir(path) {
    const r = await this.req(`/contents/${path}?ref=${encodeURIComponent(this.cfg.branch)}`);
    return Array.isArray(r) ? r : [];
  }

  // 여러 파일을 커밋 한 번으로 저장.
  // files: [{ path, text } | { path, base64 } | { path, delete: true }]
  // guards: { path: 불러올 때의 sha (새 파일이면 null) } — 다르면 덮어쓰지 않고 멈춤
  async commit(files, message, guards = {}) {
    const ref = await this.req(`/git/ref/heads/${encodeURIComponent(this.cfg.branch)}`);
    if (!ref) throw new Error('브랜치 ' + this.cfg.branch + ' 를 찾지 못했습니다');
    const headSha = ref.object.sha;
    const head = await this.req(`/git/commits/${headSha}`);

    const conflicts = [];
    for (const [path, expected] of Object.entries(guards)) {
      const cur = await this.req(`/contents/${path}?ref=${headSha}`);
      const curSha = cur && !Array.isArray(cur) ? cur.sha : null;
      if ((curSha || null) !== (expected || null)) conflicts.push(path);
    }
    if (conflicts.length) {
      const e = new Error('다른 곳에서 먼저 수정된 파일이 있어 저장하지 않았습니다: ' + conflicts.join(', '));
      e.conflicts = conflicts;
      throw e;
    }

    const tree = [];
    const newShas = {};
    for (const f of files) {
      if (f.delete) { tree.push({ path: f.path, mode: '100644', type: 'blob', sha: null }); newShas[f.path] = null; continue; }
      const blob = await this.req('/git/blobs', { method: 'POST', body: JSON.stringify({ content: f.base64 ?? b64encodeText(f.text), encoding: 'base64' }) });
      tree.push({ path: f.path, mode: '100644', type: 'blob', sha: blob.sha });
      newShas[f.path] = blob.sha;
    }
    const newTree = await this.req('/git/trees', { method: 'POST', body: JSON.stringify({ base_tree: head.tree.sha, tree }) });
    const c = await this.req('/git/commits', { method: 'POST', body: JSON.stringify({ message, tree: newTree.sha, parents: [headSha] }) });
    await this.req(`/git/refs/heads/${encodeURIComponent(this.cfg.branch)}`, { method: 'PATCH', body: JSON.stringify({ sha: c.sha, force: false }) });
    return { commit: c.sha, shas: newShas };
  }

  async recentCommits(n = 10) {
    return (await this.req(`/commits?sha=${encodeURIComponent(this.cfg.branch)}&per_page=${n}`)) || [];
  }
}

// 이미지를 가로 1600px 이하로 줄여 base64로 돌려줌
export async function prepareImage(file, max = 1600) {
  const type = /png$/i.test(file.type) ? 'image/png' : 'image/jpeg';
  const ext = type === 'image/png' ? 'png' : 'jpg';
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, max / Math.max(bmp.width, bmp.height));
  let bytes;
  if (scale === 1 && file.size < 700 * 1024 && /jpe?g|png/i.test(file.type)) {
    bytes = new Uint8Array(await file.arrayBuffer());
  } else {
    const c = document.createElement('canvas');
    c.width = Math.round(bmp.width * scale); c.height = Math.round(bmp.height * scale);
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
    const blob = await new Promise(r => c.toBlob(r, type, 0.85));
    bytes = new Uint8Array(await blob.arrayBuffer());
  }
  const name = (file.name.replace(/\.[^.]+$/, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'image').slice(0, 40);
  return { base64: b64encodeBytes(bytes), ext, name, previewUrl: URL.createObjectURL(new Blob([bytes], { type })) };
}
export function uploadPath(folder, img) {
  const stamp = new Date().toISOString().replace(/\D/g, '').slice(0, 14);
  return `assets/uploads/${folder}/${stamp}-${img.name}.${img.ext}`;
}
