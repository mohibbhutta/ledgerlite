'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const L = require('./ledger.js');
const rows = [
 {id:'abc',date:'2026-11-02',type:'income',category:'Sales',description:'Order one',cents:10001},
 {id:'def',date:'2026-11-01',type:'expense',category:'Rent',description:'Rent',cents:4001},
 {id:'ghi',date:'2026-12-15',type:'expense',category:'Marketing',description:'Campaign',cents:1200},
 {id:'jkl',date:'2026-12-16',type:'expense',category:'Rent',description:'Room',cents:500}
];
test('parseAmount uses cents accurately',()=>{assert.equal(L.parseAmount('125.10'),12510);assert.equal(L.parseAmount('1.2'),120);assert.equal(L.parseAmount('0.01'),1)});
test('rejects unsafe or invalid values',()=>{for(const x of ['0','-1','1.001','1e5','NaN','1000000000','1,000'])assert.throws(()=>L.parseAmount(x));});
test('real ISO dates only',()=>{assert.equal(L.validDate('2024-02-29'),true);assert.equal(L.validDate('2026-02-29'),false);assert.equal(L.validDate('2025-04-31'),false);assert.equal(L.validDate('2026-12-15'),true)});
test('validation trims, preserves known enums',()=>{assert.deepEqual(L.validate({date:'2026-11-02',type:'income',category:'Sales',description:'  Test  ',amount:'9.99'}),{date:'2026-11-02',type:'income',category:'Sales',description:'Test',cents:999});assert.throws(()=>L.validate({date:'2026-11-02',type:'other',category:'Sales',description:'x',amount:'1'}))});
test('summary uses integer addition and signed balance',()=>{assert.deepEqual(L.summarize(rows),{income:10001,expense:5701,balance:4300,count:4});assert.equal(L.summarize([]).balance,0)});
test('filter by month, type and case-insensitive query',()=>{assert.deepEqual(L.filterRows(rows,{month:'2026-11',type:'expense',query:'RENT'}).map(x=>x.id),['def']);assert.equal(L.filterRows(rows)[0].id,'jkl');});
test('expense totals exclude income, group correctly',()=>{assert.deepEqual(L.expenseBreakdown(rows),[{category:'Rent',cents:4501},{category:'Marketing',cents:1200}])});
test('CSV escaping and injection protection',()=>{const csv=L.toCSV([{...rows[0],description:'=HYPERLINK("malicious")'}]);assert.match(csv,/"'=HYPERLINK\(""malicious""\)"/);assert.match(csv,/"100.01"/);});
test('storage payload validation',()=>{assert.deepEqual(L.loadStored(JSON.stringify(rows)),rows);assert.equal(L.loadStored('bad JSON'),null);assert.equal(L.loadStored(JSON.stringify([rows[0],rows[0]])),null);assert.equal(L.loadStored(JSON.stringify([{...rows[0],date:'bad'}])),null)});
