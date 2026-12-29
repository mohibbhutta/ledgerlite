'use strict';
// Dependency-free DOM harness for application integration tests.
// It exercises the real scripts and HTML element IDs. It intentionally does not
// simulate layout, CSS, browser form constraints, focus trapping or downloads.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

class Element {
  constructor(tag='div') {
    this.tagName=tag.toUpperCase();this.children=[];this.listeners={};this.textContent='';this.value='';
    this.style={};this.dataset={};this.hidden=false;this.disabled=false;this.attributes={};
    this.returnValue='';this.open=false;
  }
  addEventListener(type,fn,options={}) {(this.listeners[type] ||= []).push({fn,once:options.once});}
  async dispatch(type,event={}) {
    const listeners=[...(this.listeners[type]||[])];
    for(const item of listeners) {
      if(item.once)this.listeners[type]=this.listeners[type].filter(x=>x!==item);
      await item.fn({preventDefault(){},target:this,...event});
    }
  }
  append(...elements){this.children.push(...elements);}
  replaceChildren(...elements){this.children=elements;}
  setAttribute(key,value){this.attributes[key]=String(value);}
  focus(){}
  showModal(){this.open=true;}
  close(value=this.returnValue){this.open=false;this.returnValue=value;return this.dispatch('close');}
}

function mount(storage=new Map()) {
  const html=fs.readFileSync(__dirname+'/index.html','utf8');
  const elements={};
  for(const match of html.matchAll(/<([a-z0-9]+)\b[^>]*\bid="([^"]+)"/gi))elements[match[2]]=new Element(match[1]);
  elements['type-filter'].value='all';
  const context=vm.createContext({
    document:{getElementById:id=>elements[id]||null,createElement:tag=>new Element(tag),documentElement:new Element('html')},
    localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v)},
    Intl,console,crypto:{randomUUID:()=> 'qa-entry'},setTimeout:()=>1,clearTimeout:()=>{},Blob,URL
  });
  const scripts=[...html.matchAll(/<script\b[^>]*\bsrc="([^"]+)"/g)].map(m=>m[1]);
  assert.deepEqual(scripts,['ledger.js','app.js']);
  for(const script of scripts)vm.runInContext(fs.readFileSync(__dirname+'/'+script,'utf8'),context,{filename:script});
  return {elements,storage,context};
}

test('entry scripts load; seeded totals and filtered view render correctly',async()=>{
  const {elements:e}=mount();
  assert.equal(e.count.textContent,'6');
  assert.equal(e.income.textContent,'$830.00');
  assert.equal(e.expense.textContent,'$279.00');
  assert.equal(e.balance.textContent,'$551.00');
  assert.equal(e.rows.children.length,6);
  e.search.value='PACKAGING';await e.search.dispatch('input');
  assert.equal(e.count.textContent,'1');
  assert.equal(e.expense.textContent,'$72.50');
  assert.equal(e.rows.children.length,1);
  await e['clear-filters'].dispatch('click');
  assert.equal(e.count.textContent,'6');
});

test('application validates, adds, edits and persists an entry',async()=>{
  const {elements:e,storage,context}=mount();
  await e.add.dispatch('click');
  assert.equal(e.editor.open,true);
  e.description.value='QA sale';e.amount.value='1.001';
  await e['transaction-form'].dispatch('submit');
  assert.match(e['form-error'].textContent,/two decimal places/);
  assert.equal(e.count.textContent,'6');
  e.amount.value='25.50';await e['transaction-form'].dispatch('submit');
  assert.equal(e.editor.open,false);assert.equal(e.count.textContent,'7');
  e.search.value='QA sale';await e.search.dispatch('input');
  const editButton=e.rows.children[0].children[4].children[0];
  await editButton.dispatch('click');
  assert.equal(e.amount.value,'25.50');
  e.amount.value='12.25';await e['transaction-form'].dispatch('submit');
  assert.equal(e.income.textContent,'$12.25');
  const next=mount(storage);
  assert.equal(next.elements.count.textContent,'7');
  assert.equal(JSON.parse(storage.get('ledgerlite.transactions.v1')).find(x=>x.id==='qa-entry').cents,1225);
});

test('clearing samples retains user records, honors delete cancellation and confirms deletion',async()=>{
  const {elements:e,storage}=mount();
  await e.add.dispatch('click');e.description.value='My row';e.amount.value='11.25';
  await e['transaction-form'].dispatch('submit');
  const clearing=e['clear-demo'].dispatch('click');
  await e['confirm-dialog'].close('confirm');await clearing;
  assert.equal(e.count.textContent,'1');assert.equal(e['sample-notice'].hidden,true);
  const delButton=e.rows.children[0].children[4].children[1];
  let pending=delButton.dispatch('click');await e['confirm-dialog'].close('cancel');await pending;
  assert.equal(e.count.textContent,'1');
  pending=delButton.dispatch('click');await e['confirm-dialog'].close('confirm');await pending;
  assert.equal(e.count.textContent,'0');assert.equal(e.empty.hidden,false);assert.equal(e.export.disabled,true);
  const next=mount(storage);
  assert.equal(next.elements.count.textContent,'0');
  assert.equal(next.elements['sample-notice'].hidden,true);
});

test('theme setting is persisted and system theme removes override',async()=>{
  const {elements:e,storage,context}=mount();
  e.theme.value='dark';await e.theme.dispatch('change');
  assert.equal(context.document.documentElement.dataset.theme,'dark');
  const next=mount(storage);
  assert.equal(next.context.document.documentElement.dataset.theme,'dark');
  next.elements.theme.value='system';await next.elements.theme.dispatch('change');
  assert.equal(next.context.document.documentElement.dataset.theme,undefined);
});

test('an edited sample is converted to a personal record before clearing samples',async()=>{
  const {elements:e}=mount();
  const btn=e.rows.children[0].children[4].children[0];
  await btn.dispatch('click');
  e.description.value='My revised transaction';
  await e['transaction-form'].dispatch('submit');
  const pending=e['clear-demo'].dispatch('click');
  await e['confirm-dialog'].close('confirm');
  await pending;
  assert.equal(e.count.textContent,'1');
  assert.equal(e.rows.children[0].children[1].textContent,'My revised transaction');
});
