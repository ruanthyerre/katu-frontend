// Katu demo client (typeahead + CRUD UI)
(function(){
  const DEBOUNCE_MS = 300;
  const MIN_CHARS = 2;
  const LIMIT = 20;

  window.katu = {
    getToken(){ return localStorage.getItem('katu_token'); },
    setToken(t){ localStorage.setItem('katu_token', t); },
    clearToken(){ localStorage.removeItem('katu_token'); },
    authHeaders(){ const t = this.getToken(); return t ? { 'Authorization': 'Bearer ' + t, 'Content-Type':'application/json' } : { 'Content-Type':'application/json' }; },
    isoFromLocal(input){
      if(!input) return null;
      const dt = new Date(input);
      return new Date(dt.getTime() - dt.getTimezoneOffset()*60000).toISOString();
    }
  };

  function debounce(fn, ms){ let t; return (...args)=>{ clearTimeout(t); t = setTimeout(()=>fn(...args), ms); }; }
  function el(id){ return document.getElementById(id); }
  function createSuggestionItem(label, value){ const d = document.createElement('div'); d.className='suggestion-item'; d.textContent = label; d.dataset.value = value; return d; }
  function clearChildren(node){ while(node && node.firstChild) node.removeChild(node.firstChild); }

  if (location.pathname.endsWith('/app.html')) {
    const token = katu.getToken();
    if (!token) { location.href = '/'; return; }

    const userBox = el('userBox');
    const logoutBtn = el('logoutBtn');

    async function apiGET(path){ return fetch(path, { headers: katu.authHeaders() }); }
    async function apiJSON(path, opts){
      opts = opts || {};
      opts.headers = Object.assign({}, katu.authHeaders(), opts.headers || {});
      const res = await fetch(path, opts);
      const j = await res.json().catch(()=>null);
      return { ok: res.ok, status: res.status, json: j };
    }

    (async function loadMe(){
      const r = await apiGET('/api/me');
      if (r.status === 401) { katu.clearToken(); location.href = '/'; return; }
      const j = await r.json().catch(()=>null);
      userBox.textContent = j ? (j.name || j.email || j.id) : '—';
    })();

    document.querySelectorAll('.menu-item').forEach(a=>{
      a.addEventListener('click', (e)=>{
        e.preventDefault();
        document.querySelectorAll('.menu-item').forEach(x=>x.classList.remove('active'));
        a.classList.add('active');
        const view = a.dataset.view;
        document.querySelectorAll('.view').forEach(v=>v.classList.remove('active'));
        const elView = document.getElementById('view-' + view);
        if (elView) elView.classList.add('active');
        if (view === 'patients') loadPatients();
        if (view === 'professionals') loadProfessionals();
      });
    });

    logoutBtn.addEventListener('click', ()=>{ katu.clearToken(); location.href = '/'; });

    // Patients
    const patientIdInput = el('patientIdInput');
    const createPatientBtn = el('createPatientBtn');
    const patientResult = el('patientResult');
    const patientsList = el('patientsList');
    const reloadPatients = el('reloadPatients');
    async function loadPatients(q=''){ patientsList.textContent='Carregando...'; try {
        const url = '/api/patients?query=' + encodeURIComponent(q) + '&limit=' + LIMIT;
        const r = await apiGET(url);
        if (!r.ok) { patientsList.textContent = 'Erro ao carregar'; return; }
        const arr = await r.json();
        patientsList.innerHTML = arr.map(p=>`<div class="item"><strong>${p.id}</strong> ${p.user ? '<span class="muted">'+(p.user.email||p.user.id)+'</span>':''}
          <button class="btn tiny edit-patient" data-id="${p.id}">Editar</button>
          <button class="btn tiny danger delete-patient" data-id="${p.id}">Remover</button>
        </div>`).join('') || '<div class="muted">Nenhum paciente</div>';
        document.querySelectorAll('.edit-patient').forEach(b=>{
          b.addEventListener('click', async ()=> {
            const id = b.dataset.id;
            const cpf = prompt('CPF (deixe vazio para não alterar):');
            const gender = prompt('Gênero (M/F/outro):');
            const body={};
            if (cpf) body.cpf = cpf;
            if (gender) body.gender = gender;
            if (Object.keys(body).length===0) return;
            const { ok, json } = await apiJSON('/api/patients/'+id, { method:'PATCH', body: JSON.stringify(body) });
            if (!ok) alert('Erro: ' + JSON.stringify(json)); else { alert('Atualizado'); loadPatients(); }
          });
        });
        document.querySelectorAll('.delete-patient').forEach(b=>{
          b.addEventListener('click', async ()=> {
            const id = b.dataset.id;
            if (!confirm('Remover paciente ' + id + '?')) return;
            const { ok, json } = await apiJSON('/api/patients/'+id, { method:'DELETE' });
            if (!ok) alert('Erro: ' + JSON.stringify(json)); else { alert('Removido'); loadPatients(); }
          });
        });
      } catch(e){ patientsList.textContent='Erro'; }
    }
    createPatientBtn.addEventListener('click', async ()=>{
      const id = patientIdInput.value.trim() || ('pat-'+Date.now());
      patientResult.textContent = 'Criando...';
      const { ok, json } = await apiJSON('/api/patients', { method:'POST', body: JSON.stringify({ id }) });
      patientResult.textContent = ok ? JSON.stringify(json, null,2) : JSON.stringify(json || { error:'failed' });
      loadPatients();
    });
    reloadPatients.addEventListener('click', ()=>loadPatients());

    // Professionals
    const professionalIdInput = el('professionalIdInput');
    const professionalProfessionInput = el('professionalProfessionInput');
    const createProfessionalBtn = el('createProfessionalBtn');
    const professionalResult = el('professionalResult');
    const professionalsList = el('professionalsList');
    const reloadProfessionals = el('reloadProfessionals');
    async function loadProfessionals(q=''){ professionalsList.textContent='Carregando...'; try {
        const url = '/api/professionals?query=' + encodeURIComponent(q) + '&limit=' + LIMIT;
        const r = await apiGET(url);
        if (!r.ok) { professionalsList.textContent='Erro'; return; }
        const arr = await r.json();
        professionalsList.innerHTML = arr.map(p=>`<div class="item"><strong>${p.id}</strong> ${p.profession ? '<span class="muted">('+p.profession+')</span>':''}
          <button class="btn tiny edit-professional" data-id="${p.id}">Editar</button>
          <button class="btn tiny danger delete-professional" data-id="${p.id}">Remover</button>
        </div>`).join('') || '<div class="muted">Nenhum profissional</div>';
        document.querySelectorAll('.edit-professional').forEach(b=>{
          b.addEventListener('click', async ()=> {
            const id = b.dataset.id;
            const profession = prompt('Profissão (deixe vazio para não alterar):');
            const body={};
            if (profession) body.profession = profession;
            if (Object.keys(body).length===0) return;
            const { ok, json } = await apiJSON('/api/professionals/'+id, { method:'PATCH', body: JSON.stringify(body) });
            if (!ok) alert('Erro: ' + JSON.stringify(json)); else { alert('Atualizado'); loadProfessionals(); }
          });
        });
        document.querySelectorAll('.delete-professional').forEach(b=>{
          b.addEventListener('click', async ()=> {
            const id = b.dataset.id;
            if (!confirm('Remover profissional ' + id + '?')) return;
            const { ok, json } = await apiJSON('/api/professionals/'+id, { method:'DELETE' });
            if (!ok) alert('Erro: ' + JSON.stringify(json)); else { alert('Removido'); loadProfessionals(); }
          });
        });
      } catch(e){ professionalsList.textContent='Erro'; }
    }
    createProfessionalBtn.addEventListener('click', async ()=>{
      const id = professionalIdInput.value.trim() || ('prof-'+Date.now());
      const profession = professionalProfessionInput.value.trim() || 'GENERAL';
      professionalResult.textContent = 'Criando...';
      const { ok, json } = await apiJSON('/api/professionals', { method:'POST', body: JSON.stringify({ id, profession }) });
      professionalResult.textContent = ok ? JSON.stringify(json, null,2) : JSON.stringify(json || { error:'failed' });
      loadProfessionals();
    });
    reloadProfessionals.addEventListener('click', ()=>loadProfessionals());

    // Typeahead helpers
    async function fetchPatients(query){ if (!query || query.length < MIN_CHARS) return []; const url = '/api/patients?query='+encodeURIComponent(query)+'&limit='+LIMIT; const r = await apiGET(url); if (!r.ok) return []; return await r.json(); }
    async function fetchProfessionals(query){ if (!query || query.length < MIN_CHARS) return []; const url = '/api/professionals?query='+encodeURIComponent(query)+'&limit='+LIMIT; const r = await apiGET(url); if (!r.ok) return []; return await r.json(); }

    const apptProfessionalInput = el('apptProfessionalInput');
    const apptProfessionalSuggestions = el('apptProfessionalSuggestions');
    const apptPatientInput = el('apptPatientInput');
    const apptPatientSuggestions = el('apptPatientSuggestions');
    const listApptProfessionalInput = el('listApptProfessionalInput');
    const listApptProfessionalSuggestions = el('listApptProfessionalSuggestions');

    function wireTypeahead(inputEl, suggestionsEl, fetchFn) {
      const doSearch = debounce(async ()=> {
        const q = inputEl.value.trim();
        clearChildren(suggestionsEl);
        if (q.length < MIN_CHARS) return;
        const items = await fetchFn(q);
        if (!items || items.length===0) { const n = document.createElement('div'); n.className='muted small'; n.textContent='Nenhum resultado'; suggestionsEl.appendChild(n); return; }
        for (const it of items) {
          const label = it.id + (it.profession ? ' • '+it.profession : '') + (it.user && it.user.email ? ' • '+it.user.email : '');
          const node = createSuggestionItem(label, it.id);
          node.addEventListener('click', ()=> {
            inputEl.value = it.id;
            clearChildren(suggestionsEl);
          });
          suggestionsEl.appendChild(node);
        }
      }, DEBOUNCE_MS);
      inputEl.addEventListener('input', doSearch);
      inputEl.addEventListener('blur', ()=> setTimeout(()=>clearChildren(suggestionsEl), 150));
    }

    wireTypeahead(apptProfessionalInput, apptProfessionalSuggestions, fetchProfessionals);
    wireTypeahead(apptPatientInput, apptPatientSuggestions, fetchPatients);
    wireTypeahead(listApptProfessionalInput, listApptProfessionalSuggestions, fetchProfessionals);

    // Appointments
    const apptStart = el('apptStart');
    const apptEnd = el('apptEnd');
    const createApptBtn = el('createApptBtn');
    const apptResult = el('apptResult');
    const listApptDate = el('listApptDate');
    const listApptsBtn = el('listApptsBtn');
    const apptsList = el('apptsList');

    createApptBtn.addEventListener('click', async ()=>{
      const professionalId = (apptProfessionalInput.value || '').trim() || null;
      const patientId = (apptPatientInput.value || '').trim() || null;
      const startAt = katu.isoFromLocal(apptStart.value);
      const endAt = katu.isoFromLocal(apptEnd.value);
      apptResult.textContent = 'Criando...';
      const payload = { professionalId, startAt, endAt };
      if (patientId) payload.patientId = patientId;
      const { ok, json } = await apiJSON('/api/appointments', { method:'POST', body: JSON.stringify(payload) });
      apptResult.textContent = ok ? JSON.stringify(json, null,2) : JSON.stringify(json || { error:'failed' });
      loadPatients(); loadProfessionals();
    });

    listApptsBtn.addEventListener('click', async ()=>{
      const professionalId = (listApptProfessionalInput.value || '').trim();
      const date = (listApptDate.value || '').trim();
      apptsList.innerHTML = 'Carregando...';
      try {
        const url = '/api/appointments?professionalId=' + encodeURIComponent(professionalId) + '&date=' + encodeURIComponent(date);
        const r = await fetch(url, { headers:katu.authHeaders() });
        if (!r.ok) { apptsList.textContent = 'Erro ao listar'; return; }
        const arr = await r.json();
        apptsList.innerHTML = arr.map(a=>`<div class="item"><strong>${a.id}</strong> ${a.startAt} → ${a.endAt} <span class="muted">status:${a.status}</span></div>`).join('') || '<div class="muted">Nenhum agendamento</div>';
      } catch(e){ apptsList.textContent = 'Erro'; }
    });

    loadPatients(); loadProfessionals();
  }
}
