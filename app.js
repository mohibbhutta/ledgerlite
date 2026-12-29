'use strict';
const $ = id => document.getElementById(id);
const DATA_KEY = 'ledgerlite.transactions.v1';
const THEME_KEY = 'ledgerlite.theme.v1';
const DEMO_KEY = 'ledgerlite.demo.v1';
const formatMoney = cents => new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(cents/100);
const today = () => {
  const d = new Date(), p = n => String(n).padStart(2,'0');
  return `${d.getFullYear()}-${p(d.getMonth()+1)}-${p(d.getDate())}`;
};
const initialMonth = today().slice(0,7);
const demoRows = [
 ['demo-1','05','income','Sales','Sample online orders',48000],
 ['demo-2','04','expense','Supplies','Sample packaging supplies',7250],
 ['demo-3','03','income','Services','Sample design invoice',35000],
 ['demo-4','02','expense','Marketing','Sample advertising budget',4500],
 ['demo-5','02','expense','Shipping','Sample courier fees',2150],
 ['demo-6','01','expense','Rent','Sample workspace rent',14000],
].map(([id,day,type,category,description,cents])=>({id,date:initialMonth+'-'+day,type,category,description,cents}));
let records = [], hasDemo = false, editing = null, activeRows = [], storageOK = true;
function read(key) { try { return localStorage.getItem(key); } catch { storageOK = false; return null; } }
function write(key,value) { try { localStorage.setItem(key,value); } catch { storageOK = false; $('storage-notice').hidden=false; } }
function save() { hasDemo=records.some(r=>r.id.startsWith('demo-')); write(DATA_KEY,JSON.stringify(records)); write(DEMO_KEY,JSON.stringify(hasDemo)); }
function makeId() { return globalThis.crypto?.randomUUID?.() || 'row-'+Date.now()+'-'+Math.random().toString(36).slice(2); }
function say(message) { $('status').textContent=message; clearTimeout(say.timer); say.timer=setTimeout(()=>$('status').textContent='',3800); }
const existing = read(DATA_KEY);
const stored = Ledger.loadStored(existing);
if (stored !== null) { records=stored; hasDemo=records.some(r=>r.id.startsWith('demo-')); }
else if (existing === null) { records=demoRows; hasDemo=true; save(); }
else { say('Saved data could not be read. Export any new records before leaving.'); }
$('storage-notice').hidden=storageOK;
function setTheme(value) {
  if (!['system','dark','light'].includes(value)) value='system';
  $('theme').value=value;
  if (value==='system') delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme=value;
  write(THEME_KEY,value);
}
setTheme(read(THEME_KEY) || 'system');
$('theme').addEventListener('change',e=>setTheme(e.target.value));
for (const category of Ledger.CATEGORIES) {
  const opt=document.createElement('option');opt.value=category; opt.textContent=category;$('category').append(opt);
}
function cell(text,cls) { const t=document.createElement('td');t.textContent=text;if(cls)t.className=cls;return t; }
function render() {
  const filter={month:$('month').value,type:$('type-filter').value,query:$('search').value};
  activeRows=Ledger.filterRows(records,filter);
  const m=Ledger.summarize(activeRows);
  $('income').textContent=formatMoney(m.income);
  $('expense').textContent=formatMoney(m.expense);
  $('balance').textContent=formatMoney(m.balance);
  $('balance').className=m.balance<0?'down':'';
  $('count').textContent=String(m.count);
  $('scope').textContent=`Showing ${activeRows.length} of ${records.length} records`;
  $('sample-notice').hidden=!hasDemo;
  $('rows').replaceChildren();
  $('empty').hidden=activeRows.length!==0;
  $('export').disabled=activeRows.length===0;
  for (const row of activeRows) {
    const tr=document.createElement('tr');
    tr.append(cell(row.date),cell(row.description));
    const cat=cell('');const pill=document.createElement('span');pill.className='pill';pill.textContent=row.category;cat.append(pill);tr.append(cat);
    const amount=cell((row.type==='income'?'+':'−')+formatMoney(row.cents),'amount '+(row.type==='income'?'up':'down'));tr.append(amount);
    const actions=cell('','actions');
    for (const kind of ['edit','delete']) {
      const button=document.createElement('button');button.type='button';button.className='action '+kind;
      button.textContent=kind==='edit'?'Edit':'Delete';button.setAttribute('aria-label',button.textContent+' '+row.description);
      button.addEventListener('click',()=>kind==='edit'?openEditor(row.id):removeRow(row.id));
      actions.append(button);
    }
    tr.append(actions);$('rows').append(tr);
  }
  const mix=Ledger.expenseBreakdown(activeRows);
  $('breakdown').replaceChildren();
  if (!mix.length) { const note=document.createElement('p');note.className='empty';note.textContent='No expenses in this view.';$('breakdown').append(note); }
  for (const item of mix) {
    const pct=Math.round(item.cents/m.expense*100);
    const box=document.createElement('div');box.className='bar-entry';
    const label=document.createElement('div');label.className='bar-label';
    const name=document.createElement('span');name.textContent=item.category;
    const amount=document.createElement('span');amount.textContent=formatMoney(item.cents);label.append(name,amount);
    const track=document.createElement('div');track.className='track';track.setAttribute('aria-hidden','true');
    const bar=document.createElement('span');bar.style.width=pct+'%';track.append(bar);
    const percent=document.createElement('p');percent.className='bar-pct';percent.textContent=pct+'% of expenses';
    box.append(label,track,percent);$('breakdown').append(box);
  }
}
function openEditor(id=null) {
  const rec=records.find(r=>r.id===id);editing=rec?rec.id:null;
  $('editor-title').textContent=rec?'Edit transaction':'New transaction';$('form-error').textContent='';
  $('date').value=rec?rec.date:today();$('type').value=rec?rec.type:'income';
  $('description').value=rec?rec.description:'';$('category').value=rec?rec.category:'Sales';
  $('amount').value=rec?(rec.cents/100).toFixed(2):'';
  $('editor').showModal();$('description').focus();
}
function closeEditor() { $('editor').close();editing=null; }
$('add').addEventListener('click',()=>openEditor());
$('dialog-close').addEventListener('click',closeEditor);$('cancel').addEventListener('click',closeEditor);
$('transaction-form').addEventListener('submit',e=>{
  e.preventDefault();$('form-error').textContent='';
  try {
    const entry=Ledger.validate({date:$('date').value,type:$('type').value,description:$('description').value,category:$('category').value,amount:$('amount').value});
    if (editing) records=records.map(r=>r.id===editing?{id:r.id.startsWith('demo-')?makeId():r.id,...entry}:r);
    else { if (records.length>=5000) throw new Error('This demo supports up to 5,000 records. Export and archive old records first.');const id=makeId();records.push({id,...entry}); }
    save();closeEditor();render();say('Transaction saved.');
  } catch(err) { $('form-error').textContent=err.message; }
});
function confirmAction(title,description) {
  const d=$('confirm-dialog');$('confirm-title').textContent=title;$('confirm-text').textContent=description;d.returnValue='cancel';
  return new Promise(resolve=>{d.addEventListener('close',()=>resolve(d.returnValue==='confirm'),{once:true});d.showModal();});
}
async function removeRow(id) {
  const row=records.find(r=>r.id===id);
  if (!row || !await confirmAction('Delete transaction?',`Delete “${row.description}”? This cannot be undone.`)) return;
  records=records.filter(r=>r.id!==id);save();render();say('Transaction deleted.');
}
$('clear-demo').addEventListener('click',async()=>{
  if(!await confirmAction('Clear sample records?', 'Only fictional sample records will be removed. Your added records will be kept.'))return;
  records=records.filter(r=>!r.id.startsWith('demo-'));hasDemo=false;save();render();say('Demo records removed.');
});
for(const id of ['month','type-filter','search']) $(id).addEventListener(id==='search'?'input':'change',render);
$('clear-filters').addEventListener('click',()=>{$('month').value='';$('type-filter').value='all';$('search').value='';render();});
$('export').addEventListener('click',()=>{
  if(!activeRows.length)return;const blob=new Blob(['\ufeff',Ledger.toCSV(activeRows)],{type:'text/csv;charset=utf-8'}), url=URL.createObjectURL(blob);
  const link=document.createElement('a');link.href=url;link.download='ledgerlite-'+today()+'.csv';document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);say('CSV exported.');
});
render();
