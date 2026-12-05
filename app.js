'use strict';
const cfg = window.notebook;
const el = id => document.getElementById(id);
let token = '', notes = [], mode, selected, busy = false;
for (const id of ['name','business','location','education']) el(id).textContent = cfg[id];
function lock() {
  token = ''; notes = [];
  el('account').textContent = 'লগইন'; el('add').hidden = true;
  el('list').replaceChildren(); el('state').hidden = false;
  el('stateTitle').textContent = 'আপনার নোটবুক খুলুন';
  el('hint').textContent = 'ব্যবসার নোট দেখতে ও লিখতে লগইন করুন।';
  el('open').hidden = false; el('notice').textContent = '';
}
function show(action, note) {
  mode = action; selected = note;
  el('form').reset(); el('error').textContent = '';
  const login = action === 'login', edit = action === 'edit' || action === 'add';
  el('credentials').hidden = !login; el('editor').hidden = !edit;
  for (const id of ['user','pass']) el(id).required = login;
  for (const id of ['titleInput','bodyInput']) el(id).required = edit;
  el('heading').textContent = {login:'খাতায় লগইন',add:'নতুন নোট',edit:'নোট সম্পাদনা',delete:'এই নোট মুছে ফেলবেন?'}[action];
  el('submit').textContent = login ? 'লগইন' : action === 'delete' ? 'মুছে ফেলুন' : 'সংরক্ষণ';
  if (note) {
    el('titleInput').value = note.title; el('bodyInput').value = note.body;
    if (action === 'delete') el('error').textContent = note.title;
  }
  el('modal').showModal();
}
function render() {
  el('account').textContent = 'লগআউট'; el('add').hidden = false;
  el('open').hidden = true; el('state').hidden = notes.length > 0;
  el('stateTitle').textContent = 'এখনো কোনো নোট নেই';
  el('hint').textContent = 'প্রথম নোট লিখতে “নতুন নোট” চাপুন।';
  el('list').replaceChildren();
  for (const n of notes) {
    const row = document.createElement('article'); row.className = 'entry';
    for (const [tag,value] of [['time',new Date(n.created_at).toLocaleDateString('bn-BD')],['h3',n.title],['p',n.body]]) {
      const item = document.createElement(tag); item.textContent = value; row.append(item);
    }
    for (const [action,label] of [['edit','সম্পাদনা'],['delete','মুছুন']]) {
      const btn = document.createElement('button'); btn.className = 'quiet'; btn.textContent = label;
      btn.onclick = () => show(action,n); row.append(btn);
    }
    el('list').append(row);
  }
}
async function request(path, method, data, representation = false) {
  const headers = {apikey:cfg.publishableKey,'Content-Type':'application/json'};
  if (token) headers.Authorization = 'Bearer ' + token;
  if (representation) headers.Prefer = 'return=representation';
  let r;
  try { r = await fetch(cfg.projectUrl.replace(/\/$/,'') + path,{method,headers,body:data && JSON.stringify(data)}); }
  catch {throw Error('সংযোগ পাওয়া যায়নি। ইন্টারনেট সংযোগ পরীক্ষা করুন।');}
  if (!r.ok) {
    if (token && r.status === 401) {lock(); el('modal').close(); el('notice').textContent = 'সেশন শেষ হয়েছে। আবার লগইন করুন।';}
    throw Error(path.startsWith('/auth') ? 'লগইন হয়নি। Username ও Password পরীক্ষা করুন।' : 'অনুরোধ সম্পন্ন হয়নি। আবার চেষ্টা করুন।');
  }
  const raw = await r.text(); return raw ? JSON.parse(raw) : null;
}
el('account').onclick = () => token ? lock() : show('login');
el('open').onclick = () => show('login'); el('add').onclick = () => show('add');
el('cancel').onclick = () => el('modal').close();
el('modal').oncancel = event => {if (busy) event.preventDefault();};
el('modal').onclose = () => {el('form').reset(); selected = null;};
el('form').onsubmit = async event => {
  event.preventDefault(); if (busy) return;
  busy = true; el('submit').disabled = el('cancel').disabled = true; el('error').textContent = '';
  try {
    const table = '/rest/v1/business_notes';
    if (mode === 'login') {
      if (!cfg.projectUrl || !cfg.publishableKey || !cfg.username || !cfg.loginEmail) throw Error('লগইন চালু করতে সাইটের মালিককে অ্যাকাউন্ট সেটআপ শেষ করতে হবে।');
      if (el('user').value.trim() !== cfg.username) throw Error('Username বা Password সঠিক নয়।');
      token = (await request('/auth/v1/token?grant_type=password','POST',{email:cfg.loginEmail,password:el('pass').value})).access_token;
      try {notes = await request(table+'?select=*&order=created_at.desc','GET');} catch(e){lock(); throw e;}
    } else {
      const path = selected ? table+'?id=eq.'+encodeURIComponent(selected.id)+'&revision=eq.'+selected.revision : table;
      let data;
      if (mode !== 'delete') {
        data = {title:el('titleInput').value.trim(),body:el('bodyInput').value.trim()};
        if (!data.title || !data.body) throw Error('শিরোনাম ও নোট দুটিই লিখুন।');
        if (selected) data.revision = selected.revision + 1;
      }
      const rows = await request(path,{add:'POST',edit:'PATCH',delete:'DELETE'}[mode],data,true);
      if (!rows.length) {
        notes = await request(table+'?select=*&order=created_at.desc','GET');
        el('notice').textContent = 'নোটটি অন্য জায়গা থেকে বদলেছে। সর্বশেষ তালিকা দেখানো হয়েছে।';
      } else {
        notes = mode === 'add' ? [rows[0],...notes] : mode === 'delete' ? notes.filter(n=>n.id!==selected.id) : notes.map(n=>n.id===selected.id ? rows[0] : n);
        el('notice').textContent = '';
      }
    }
    render(); el('modal').close();
  } catch(e) {el('error').textContent = e.message;}
  finally {busy = false; el('submit').disabled = el('cancel').disabled = false;}
};
