// 오답노트: 문제 사진을 찍어 과목별로 저장하고 복습하는 앱
const DEFAULT_SUBJECTS = [
  { name: '국어', color: '#ef4444' },
  { name: '수학', color: '#3b82f6' },
  { name: '영어', color: '#10b981' },
  { name: '과학', color: '#8b5cf6' },
  { name: '사회', color: '#f59e0b' },
];
const COLORS = ['#ef4444', '#f97316', '#f59e0b', '#10b981', '#06b6d4', '#3b82f6', '#8b5cf6', '#ec4899', '#64748b'];
const REASONS = ['개념 부족', '계산 실수', '문제 잘못 읽음', '시간 부족', '찍어서 맞힘', '기타'];
const MAX_IMAGE_SIDE = 1600;

const $ = (sel, el = document) => el.querySelector(sel);
const view = $('#view');
const titleEl = $('#title');
const backBtn = $('#backBtn');
const fab = $('#fab');

const esc = (s = '') =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const fmtDate = (ts) => {
  const d = new Date(ts);
  return `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`;
};

function toast(msg) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toast._t);
  toast._t = setTimeout(() => t.classList.remove('show'), 1800);
}

// 사진을 줄여서 저장 공간을 아낍니다.
function compressImage(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, MAX_IMAGE_SIDE / Math.max(img.width, img.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL('image/jpeg', 0.85));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('사진을 읽을 수 없어요'));
    };
    img.src = url;
  });
}

async function ensureDefaults() {
  const subjects = await DB.getAll('subjects');
  if (subjects.length) return;
  for (const [i, s] of DEFAULT_SUBJECTS.entries()) {
    await DB.put('subjects', { id: DB.uid(), name: s.name, color: s.color, order: i, createdAt: Date.now() });
  }
}

async function getSubjects() {
  const list = await DB.getAll('subjects');
  return list.sort((a, b) => a.order - b.order);
}

// ---------- 라우팅 ----------
function go(hash) {
  location.hash = hash;
}

function setHeader(title, { back = false, showFab = true } = {}) {
  titleEl.textContent = title;
  backBtn.hidden = !back;
  fab.hidden = !showFab;
}

async function render() {
  const [route, id] = location.hash.replace(/^#\/?/, '').split('/');
  window.scrollTo(0, 0);
  try {
    if (route === 'subject' && id) return await renderSubject(id);
    if (route === 'note' && id) return await renderNote(id);
    if (route === 'new') return await renderForm(null, id);
    if (route === 'edit' && id) return await renderForm(id);
    if (route === 'subjects') return await renderManageSubjects();
    return await renderHome();
  } catch (e) {
    console.error(e);
    view.innerHTML = `<p class="empty">문제가 생겼어요: ${esc(e.message)}</p>`;
  }
}

// ---------- 홈: 과목 목록 ----------
async function renderHome() {
  setHeader('오답노트');
  fab.dataset.subject = '';
  const [subjects, notes] = await Promise.all([getSubjects(), DB.getAll('notes')]);
  const stats = {};
  for (const n of notes) {
    stats[n.subjectId] ??= { total: 0, todo: 0 };
    stats[n.subjectId].total++;
    if (!n.mastered) stats[n.subjectId].todo++;
  }
  const todoTotal = notes.filter((n) => !n.mastered).length;

  view.innerHTML = `
    <section class="summary">
      <div><strong>${notes.length}</strong><span>전체 오답</span></div>
      <div><strong>${todoTotal}</strong><span>복습할 문제</span></div>
      <div><strong>${notes.length - todoTotal}</strong><span>완료</span></div>
    </section>
    <section class="subject-grid">
      ${subjects
        .map((s) => {
          const st = stats[s.id] || { total: 0, todo: 0 };
          return `<a class="subject-card" href="#/subject/${s.id}" style="--c:${s.color}">
            <span class="subject-name">${esc(s.name)}</span>
            <span class="subject-count">${st.total}문제</span>
            ${st.todo ? `<span class="badge">복습 ${st.todo}</span>` : ''}
          </a>`;
        })
        .join('')}
      <a class="subject-card add" href="#/subjects">＋ 과목 추가</a>
    </section>
    ${notes.length === 0 ? '<p class="empty">아래 <b>📷 문제 찍기</b>를 눌러 첫 오답을 저장해 보세요.</p>' : ''}
  `;
}

// ---------- 과목별 오답 목록 ----------
async function renderSubject(subjectId) {
  const subject = await DB.get('subjects', subjectId);
  if (!subject) return go('#/');
  setHeader(subject.name, { back: true });
  fab.dataset.subject = subjectId;

  const notes = (await DB.notesBySubject(subjectId)).sort((a, b) => b.createdAt - a.createdAt);
  const filter = sessionStorage.getItem('filter') || 'todo';
  const shown = notes.filter((n) => (filter === 'all' ? true : filter === 'done' ? n.mastered : !n.mastered));

  view.innerHTML = `
    <div class="tabs" role="tablist">
      ${[
        ['todo', `복습할 문제 ${notes.filter((n) => !n.mastered).length}`],
        ['done', `완료 ${notes.filter((n) => n.mastered).length}`],
        ['all', `전체 ${notes.length}`],
      ]
        .map(([k, label]) => `<button role="tab" data-filter="${k}" class="${k === filter ? 'active' : ''}">${label}</button>`)
        .join('')}
    </div>
    <ul class="note-list">
      ${shown
        .map(
          (n) => `<li><a href="#/note/${n.id}" class="note-item">
            <img src="${n.image}" alt="" loading="lazy" />
            <div class="note-meta">
              <div class="note-title">${esc(n.title || '제목 없는 문제')}</div>
              <div class="note-sub">${fmtDate(n.createdAt)}${n.reasons?.length ? ' · ' + esc(n.reasons.join(', ')) : ''}</div>
              <div class="note-sub">${n.mastered ? '✅ 완료' : `다시 푼 횟수 ${n.reviewCount || 0}회`}</div>
            </div>
          </a></li>`
        )
        .join('')}
    </ul>
    ${shown.length === 0 ? `<p class="empty">${notes.length ? '이 목록에는 문제가 없어요.' : '아직 저장한 오답이 없어요.'}</p>` : ''}
  `;
  view.querySelectorAll('[data-filter]').forEach((b) =>
    b.addEventListener('click', () => {
      sessionStorage.setItem('filter', b.dataset.filter);
      renderSubject(subjectId);
    })
  );
}

// ---------- 오답 상세 ----------
async function renderNote(noteId) {
  const n = await DB.get('notes', noteId);
  if (!n) return go('#/');
  const subject = await DB.get('subjects', n.subjectId);
  setHeader(subject?.name || '오답', { back: true, showFab: false });

  const field = (label, value) =>
    value ? `<div class="field"><div class="label">${label}</div><div class="value">${esc(value)}</div></div>` : '';

  view.innerHTML = `
    <article class="note-detail">
      <img class="note-photo" src="${n.image}" alt="문제 사진" />
      <h2>${esc(n.title || '제목 없는 문제')}</h2>
      <p class="note-sub">${fmtDate(n.createdAt)} 저장 · 다시 푼 횟수 ${n.reviewCount || 0}회${
        n.lastReviewedAt ? ` · 마지막 복습 ${fmtDate(n.lastReviewedAt)}` : ''
      }</p>
      ${n.reasons?.length ? `<div class="chips static">${n.reasons.map((r) => `<span class="chip on">${esc(r)}</span>`).join('')}</div>` : ''}
      <div class="answer-row">
        ${field('내가 쓴 답', n.myAnswer)}
        ${n.correctAnswer ? `<div class="field"><div class="label">정답</div><button class="value reveal" id="reveal">눌러서 정답 보기</button></div>` : ''}
      </div>
      ${field('메모 / 풀이', n.memo)}
      <div class="actions">
        <button id="reviewBtn" class="primary">다시 풀었어요 (+1)</button>
        <button id="masterBtn">${n.mastered ? '복습 목록으로 되돌리기' : '완벽히 알아요 ✅'}</button>
        <button id="editBtn">수정</button>
        <button id="deleteBtn" class="danger">삭제</button>
      </div>
    </article>
  `;

  $('.note-photo').addEventListener('click', () => {
    $('#viewerImg').src = n.image;
    $('#viewer').showModal();
  });
  $('#reveal')?.addEventListener('click', (e) => {
    e.target.textContent = n.correctAnswer;
    e.target.classList.add('shown');
  });
  $('#reviewBtn').addEventListener('click', async () => {
    n.reviewCount = (n.reviewCount || 0) + 1;
    n.lastReviewedAt = Date.now();
    await DB.put('notes', n);
    toast('복습 기록을 남겼어요');
    renderNote(noteId);
  });
  $('#masterBtn').addEventListener('click', async () => {
    n.mastered = !n.mastered;
    await DB.put('notes', n);
    toast(n.mastered ? '완료로 옮겼어요' : '복습 목록으로 되돌렸어요');
    renderNote(noteId);
  });
  $('#editBtn').addEventListener('click', () => go(`#/edit/${noteId}`));
  $('#deleteBtn').addEventListener('click', async () => {
    if (!confirm('이 오답을 삭제할까요? 되돌릴 수 없어요.')) return;
    await DB.delete('notes', noteId);
    toast('삭제했어요');
    go(`#/subject/${n.subjectId}`);
  });
}

// ---------- 오답 추가 / 수정 ----------
async function renderForm(noteId, presetSubjectId) {
  const subjects = await getSubjects();
  const n = noteId ? await DB.get('notes', noteId) : null;
  if (noteId && !n) return go('#/');
  setHeader(n ? '오답 수정' : '오답 추가', { back: true, showFab: false });

  const selected = n?.subjectId || presetSubjectId || sessionStorage.getItem('lastSubject') || subjects[0]?.id;
  let image = n?.image || null;
  const reasons = new Set(n?.reasons || []);

  view.innerHTML = `
    <form id="noteForm" class="note-form">
      <div class="photo-box" id="photoBox">
        ${image ? `<img src="${image}" alt="미리보기" />` : '<span>문제 사진을 올려 주세요</span>'}
      </div>
      <div class="photo-buttons">
        <label class="btn">📷 카메라로 찍기<input type="file" accept="image/*" capture="environment" hidden data-photo /></label>
        <label class="btn">🖼️ 앨범에서 고르기<input type="file" accept="image/*" hidden data-photo /></label>
      </div>

      <label>과목
        <select name="subjectId" required>
          ${subjects.map((s) => `<option value="${s.id}" ${s.id === selected ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}
        </select>
      </label>
      <label><span>제목 <small>(선택)</small></span>
        <input name="title" placeholder="예: 2025 6월 모평 21번" value="${esc(n?.title)}" />
      </label>
      <fieldset>
        <legend>왜 틀렸나요?</legend>
        <div class="chips">
          ${REASONS.map((r) => `<button type="button" class="chip ${reasons.has(r) ? 'on' : ''}" data-reason="${r}">${r}</button>`).join('')}
        </div>
      </fieldset>
      <div class="two-col">
        <label>내가 쓴 답<input name="myAnswer" value="${esc(n?.myAnswer)}" /></label>
        <label>정답<input name="correctAnswer" value="${esc(n?.correctAnswer)}" /></label>
      </div>
      <label>메모 / 풀이
        <textarea name="memo" rows="5" placeholder="헷갈린 개념, 올바른 풀이 순서 등을 적어 두세요">${esc(n?.memo)}</textarea>
      </label>
      <button type="submit" class="primary big">저장하기</button>
    </form>
  `;

  const form = $('#noteForm');
  form.querySelectorAll('[data-photo]').forEach((input) =>
    input.addEventListener('change', async () => {
      const file = input.files?.[0];
      if (!file) return;
      $('#photoBox').innerHTML = '<span>사진 처리 중…</span>';
      try {
        image = await compressImage(file);
        $('#photoBox').innerHTML = `<img src="${image}" alt="미리보기" />`;
      } catch (e) {
        $('#photoBox').innerHTML = `<span>${esc(e.message)}</span>`;
      }
      input.value = '';
    })
  );
  form.querySelectorAll('[data-reason]').forEach((b) =>
    b.addEventListener('click', () => {
      const r = b.dataset.reason;
      reasons.has(r) ? reasons.delete(r) : reasons.add(r);
      b.classList.toggle('on');
    })
  );
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!image) return toast('문제 사진을 먼저 올려 주세요');
    const fd = new FormData(form);
    const note = {
      ...(n || { id: DB.uid(), createdAt: Date.now(), reviewCount: 0, mastered: false }),
      subjectId: fd.get('subjectId'),
      title: fd.get('title').trim(),
      myAnswer: fd.get('myAnswer').trim(),
      correctAnswer: fd.get('correctAnswer').trim(),
      memo: fd.get('memo').trim(),
      reasons: [...reasons],
      image,
      updatedAt: Date.now(),
    };
    await DB.put('notes', note);
    sessionStorage.setItem('lastSubject', note.subjectId);
    toast('저장했어요');
    if (n) history.back();
    else location.replace(`#/subject/${note.subjectId}`);
  });
}

// ---------- 과목 관리 ----------
async function renderManageSubjects() {
  setHeader('과목 관리', { back: true, showFab: false });
  const [subjects, notes] = await Promise.all([getSubjects(), DB.getAll('notes')]);
  const count = (id) => notes.filter((n) => n.subjectId === id).length;

  view.innerHTML = `
    <form id="addSubject" class="add-subject">
      <input name="name" placeholder="새 과목 이름 (예: 한국사)" maxlength="20" required />
      <button class="primary">추가</button>
    </form>
    <ul class="subject-manage">
      ${subjects
        .map(
          (s, i) => `<li style="--c:${s.color}">
            <span class="dot"></span>
            <span class="grow">${esc(s.name)} <small>${count(s.id)}문제</small></span>
            <button data-up="${s.id}" ${i === 0 ? 'disabled' : ''} aria-label="위로">↑</button>
            <button data-rename="${s.id}">이름 변경</button>
            <button data-del="${s.id}" class="danger">삭제</button>
          </li>`
        )
        .join('')}
    </ul>
  `;

  $('#addSubject').addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = new FormData(e.target).get('name').trim();
    if (!name) return;
    if (subjects.some((s) => s.name === name)) return toast('이미 있는 과목이에요');
    await DB.put('subjects', {
      id: DB.uid(),
      name,
      color: COLORS[subjects.length % COLORS.length],
      order: subjects.length ? Math.max(...subjects.map((s) => s.order)) + 1 : 0,
      createdAt: Date.now(),
    });
    toast(`'${name}' 과목을 추가했어요`);
    renderManageSubjects();
  });
  view.querySelectorAll('[data-rename]').forEach((b) =>
    b.addEventListener('click', async () => {
      const s = subjects.find((x) => x.id === b.dataset.rename);
      const name = prompt('새 과목 이름', s.name)?.trim();
      if (!name || name === s.name) return;
      await DB.put('subjects', { ...s, name });
      renderManageSubjects();
    })
  );
  view.querySelectorAll('[data-up]').forEach((b) =>
    b.addEventListener('click', async () => {
      const i = subjects.findIndex((x) => x.id === b.dataset.up);
      const [a, c] = [subjects[i - 1], subjects[i]];
      await DB.put('subjects', { ...a, order: c.order });
      await DB.put('subjects', { ...c, order: a.order });
      renderManageSubjects();
    })
  );
  view.querySelectorAll('[data-del]').forEach((b) =>
    b.addEventListener('click', async () => {
      const s = subjects.find((x) => x.id === b.dataset.del);
      const c = count(s.id);
      const msg = c ? `'${s.name}' 과목과 안에 있는 오답 ${c}개를 모두 삭제할까요? 되돌릴 수 없어요.` : `'${s.name}' 과목을 삭제할까요?`;
      if (!confirm(msg)) return;
      for (const n of notes.filter((n) => n.subjectId === s.id)) await DB.delete('notes', n.id);
      await DB.delete('subjects', s.id);
      renderManageSubjects();
    })
  );
}

// ---------- 백업 ----------
async function exportData() {
  const data = {
    app: 'odapnote',
    version: 1,
    exportedAt: new Date().toISOString(),
    subjects: await DB.getAll('subjects'),
    notes: await DB.getAll('notes'),
  };
  const blob = new Blob([JSON.stringify(data)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `오답노트-백업-${fmtDate(Date.now()).replace(/\./g, '')}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

async function importData(file) {
  const data = JSON.parse(await file.text());
  if (data.app !== 'odapnote') throw new Error('오답노트 백업 파일이 아니에요');
  if (!confirm(`과목 ${data.subjects.length}개, 오답 ${data.notes.length}개를 불러올까요? 같은 항목은 덮어써요.`)) return;
  for (const s of data.subjects) await DB.put('subjects', s);
  for (const n of data.notes) await DB.put('notes', n);
  toast('백업을 불러왔어요');
  render();
}

// ---------- 공통 이벤트 ----------
backBtn.addEventListener('click', () => (history.length > 1 ? history.back() : go('#/')));
fab.addEventListener('click', () => go(`#/new${fab.dataset.subject ? '/' + fab.dataset.subject : ''}`));

const menu = $('#menu');
$('#menuBtn').addEventListener('click', () => menu.showModal());
menu.addEventListener('click', async (e) => {
  const action = e.target.dataset?.action;
  if (e.target === menu || action === 'close') menu.close();
  if (action === 'manage-subjects') { menu.close(); go('#/subjects'); }
  if (action === 'export') { menu.close(); exportData(); }
});
$('#importInput').addEventListener('change', async (e) => {
  menu.close();
  const file = e.target.files?.[0];
  e.target.value = '';
  if (!file) return;
  try { await importData(file); } catch (err) { toast(err.message || '불러오기에 실패했어요'); }
});
$('#viewer').addEventListener('click', () => $('#viewer').close());

window.addEventListener('hashchange', render);

(async () => {
  await ensureDefaults();
  render();
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
})();
