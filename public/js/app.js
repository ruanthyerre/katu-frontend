// Lightweight client helper for Katu demo (updated: dynamic selects + autosync)
(function(){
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

  // If on app.html - wire interactions
  if (location.pathname.endsWith('/app.html')) {
    const token = katu.getToken();
    if (!token) { location.href = '/'; return; }

    const userBox = document.getElementById('userBox');
    const logoutBtn = document.getElementById('logoutBtn');

    async function apiGET(path){
      const res = await fetch(path, { headers: katu.authHeaders() });
      return res;
    }
    async function apiJSON(path, opts){
      opts = opts || {};
      opts.headers = Object.assign({}, katu.authHeaders(), opts.headers || {});
      const res = await fetch(path, opts);
      const j = await res.json().catch(()=>null);
      return { ok: res.ok, status: res.status, json: j };
    }

    // fetch me
    (async function loadMe(){
      const r = await apiGET('/api/me');
      if (r.status === 401) { katu.clearToken(); location.href = '/'; return; }
      const j = await r.json().catch(()=>null);
      userBox.textContent = j ? (j.name || j.email || j.id) : '—';
    })();

    // simple view router
    document.querySelectorAll('.menu-item').forEach(a=>{
      a.addEventListener('click', (e)=>{
        e.preventDefault();
        document.querySelectorAll('.menu-item').forEach(x=>x.classList.remove('active'));
        a.classList.add('active');
        const view = a.dataset.view;
        document.querySelectorAll('.view').forEach(v=>v.classList.remove('active'));
        const el = document.getElementById('view-' + view);
        if (el) el.classList.add('active');

        if (view === 'patients') loadPatients();
        if (view === 'professionals') loadProfessionals();
        if (view === 'appointments') { /* no-op */ }
      });
    });

    logoutBtn.addEventListener('click', ()=>{
      katu.clearToken();
      location.href = '/';
    });

    // Patients
    const patientIdInput = document.getElementById('patientIdInput');
    const createPatientBtn = document.getElementById('createPatientBtn');
    const patientResult = document.getElementById('patientResult');
    const patientsList = document.getElementById('patientsList');
    const reloadPatients = document.getElementById('reloadPatients');
    const apptPatientSelect = document.getElementById('apptPatient');
    const listApptProfessionalSelect = document.getElementById('listApptProfessional');

    async function loadPatients(){
      patientsList.textContent = 'Carregando...';
      try {
        const r = await apiGET('/api/patients');
        if (!r.ok) { patientsList.textContent = 'Erro ao carregar'; return; }
        const arr = await r.json();
        patientsList.innerHTML = arr.map(p=>`<div class="item"><strong>${p.id}</strong> ${p.userId ? '<span class="muted">user:'+p.userId+'</span>':''}</div>`).join('') || '<div class="muted">Nenhum paciente</div>';

        // populate appointments patient select: include an "Auto-link" option first
        if (apptPatientSelect) {
          apptPatientSelect.innerHTML = '<option value="">Auto-link (meu paciente)</option>' + arr.map(p=>`<option value="${p.id}">${p.id}${p.userId? ' • user:'+p.userId:''}</option>`).join('');
        }
      } catch (err){ patientsList.textContent = 'Erro'; }
    }
    createPatientBtn.addEventListener('click', async ()=>{
      const id = patientIdInput.value.trim() || ('pat-'+Date.now());
      patientResult.textContent = 'Criando...';
      const { ok, json } = await apiJSON('/api/patients', { method: 'POST', body: JSON.stringify({ id }) });
      if (!ok) patientResult.textContent = JSON.stringify(json || { error: 'failed' });
      else { patientResult.textContent = JSON.stringify(json, null, 2); loadPatients(); }
    });
    reloadPatients.addEventListener('click', loadPatients);

    // Professionals
    const professionalIdInput = document.getElementById('professionalIdInput');
    const professionalProfessionInput = document.getElementById('professionalProfessionInput');
    const createProfessionalBtn = document.getElementById('createProfessionalBtn');
    const professionalResult = document.getElementById('professionalResult');
    const professionalsList = document.getElementById('professionalsList');
    const reloadProfessionals = document.getElementById('reloadProfessionals');
    const apptProfessionalSelect = document.getElementById('apptProfessional');

    async function loadProfessionals(){
      professionalsList.textContent = 'Carregando...';
      try {
        const r = await apiGET('/api/professionals');
        if (!r.ok) { professionalsList.textContent = 'Erro'; return; }
        const arr = await r.json();
        professionalsList.innerHTML = arr.map(p=>`<div class="item"><strong>${p.id}</strong> ${p.profession ? '<span class="muted">('+p.profession+')</span>':''}</div>`).join('') || '<div class="muted">Nenhum profissional</div>';

        // populate select(s)
        if (apptProfessionalSelect) apptProfessionalSelect.innerHTML = '<option value="">(selecione)</option>' + arr.map(p=>`<option value="${p.id}">${p.id}${p.profession? ' • '+p.profession:''}</option>`).join('');
        if (listApptProfessionalSelect) listApptProfessionalSelect.innerHTML = '<option value="">(todos)</option>' + arr.map(p=>`<option value="${p.id}">${p.id}${p.profession? ' • '+p.profession:''}</option>`).join('');
      } catch (err){ professionalsList.textContent = 'Erro'; }
    }
    createProfessionalBtn.addEventListener('click', async ()=>{
      const id = professionalIdInput.value.trim() || ('prof-'+Date.now());
      const profession = professionalProfessionInput.value.trim() || 'GENERAL';
      professionalResult.textContent = 'Criando...';
      const { ok, json } = await apiJSON('/api/professionals', { method: 'POST', body: JSON.stringify({ id, profession }) });
      if (!ok) professionalResult.textContent = JSON.stringify(json || { error: 'failed' });
      else { professionalResult.textContent = JSON.stringify(json, null, 2); loadProfessionals(); }
    });
    reloadProfessionals.addEventListener('click', loadProfessionals);

    // Appointments
    const apptStart = document.getElementById('apptStart');
    const apptEnd = document.getElementById('apptEnd');
    const createApptBtn = document.getElementById('createApptBtn');
    const apptResult = document.getElementById('apptResult');

    const listApptDate = document.getElementById('listApptDate');
    const listApptsBtn = document.getElementById('listApptsBtn');
    const apptsList = document.getElementById('apptsList');

    createApptBtn.addEventListener('click', async ()=>{
      const professionalId = (apptProfessionalSelect.value || '').trim() || null;
      const patientId = (apptPatientSelect.value || '').trim() || null; // empty means auto-link
      const startAt = katu.isoFromLocal(apptStart.value);
      const endAt = katu.isoFromLocal(apptEnd.value);
      apptResult.textContent = 'Criando...';

      // if patientId is empty, we intentionally send nothing to trigger backend auto-link/creation
      const payload: any = { professionalId, startAt, endAt };
      if (patientId) payload.patientId = patientId;

      const { ok, json } = await apiJSON('/api/appointments', { method: 'POST', body: JSON.stringify(payload) });
      apptResult.textContent = ok ? JSON.stringify(json, null, 2) : JSON.stringify(json || { error:'failed' });
      // refresh lists slightly to reflect newly created patient if backend created one
      loadPatients();
      loadProfessionals();
    });

    listApptsBtn.addEventListener('click', async ()=>{
      const professionalId = (listApptProfessionalSelect.value || '').trim();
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

    // initial data
    loadPatients(); loadProfessionals();
  } // end app.html behavior
})();
