import test from 'node:test';
import assert from 'node:assert/strict';
import { createDeviceStore } from '../assets/js/device-store.js';
import { migrateHydration, mergeBottleDrink, dayTotal, todayKey, daysBetween } from '../assets/js/hydration.js';
import { createRecorder, toCsv, toTextLog, MAX_SAMPLES } from '../assets/js/diagnostics.js';
import { isProtocolEntryRecent, PROTOCOL_PAGE_SIZE, PROTOCOL_RETENTION_MS, createProtocolLogStore } from '../assets/js/protocol-log.js';
import { calibrationPoints, guidedPoints, motionAlignment } from '../assets/js/device-panel.js';
const event = { deviceId: 'ABCDEF123456', id: '00000001', kind: 'removal', amountMl: 200, epochSeconds: null };
function memory() { const data=new Map(); return { getItem: key => data.get(key) ?? null, setItem: (key,value) => data.set(key,value) }; }

test('event synchronization is idempotent and device-specific', () => {
  const store=createDeviceStore(memory());
  store.put(event); store.put(event); store.put({...event, deviceId:'ABCDEF123457'});
  assert.equal(store.load().length,2);
  assert.throws(() => store.put({...event, amountMl:300}), /Widersprüchliche/);
  store.resolve(event.deviceId,event.id,'discarded');
  assert.equal(store.load()[0].resolution,'discarded');
});
test('storage failure never confirms an event and corrupted storage is preserved', () => {
  const store=createDeviceStore({ getItem:()=>null, setItem:()=>{throw new Error('quota');} });
  assert.throws(()=>store.put(event),/quota/);
  const corrupt=createDeviceStore({getItem:()=>'{broken',setItem:()=>assert.fail()});
  assert.throws(()=>corrupt.load());
});
test('unknown time needs an explicit choice; refill and duplicate events never book drinks', () => {
  const data={drinks:[],processedDeviceEvents:[]};
  assert.throws(()=>mergeBottleDrink(data,event,null,200),/Zeitpunkt/);
  assert.throws(()=>mergeBottleDrink(data,{...event,kind:'refill'},new Date(),200));
  const once=mergeBottleDrink(data,event,new Date().toISOString(),180);
  assert.equal(once.drinks[0].amount,180);
  assert.equal(mergeBottleDrink(once,event,new Date(),180),once);
  const undone={...once,drinks:[]};
  assert.equal(mergeBottleDrink(undone,event,new Date(),180).drinks.length,0);
});
test('legacy data migrates without removing records; demo data does not advance goals', () => {
  const time=new Date().toISOString(), date=todayKey();
  const saved=migrateHydration({goal:2000,reminderFrequency:'bad',drinks:[{date,time,amount:250,source:'bottle'},{date,time,amount:200,source:'manual'}],earned:['first-sip']});
  assert.equal(saved.drinks.length,2); assert.equal(saved.drinks[0].source,'demo');
  assert.equal(dayTotal(saved,date),200); assert.deepEqual(saved.earned,['first-sip']);
  assert.equal(saved.reminderFrequency,60);
  assert.equal(daysBetween('2026-03-28','2026-03-30'),2);
});
test('calibration steps validate total volume and permit finer experimental spacing', () => {
  assert.equal(calibrationPoints('0,100,200,300,400,500,600,700,800,900,1000').length,11);
  assert.deepEqual(calibrationPoints('0,200'), [0,200]);
  assert.deepEqual(guidedPoints(600), [0,200,400,600]);
  assert.deepEqual(guidedPoints(725), [0,242,483,725]);
  for (let ml = 1; ml <= 1000; ml++) {
    const points = guidedPoints(ml);
    assert.equal(points.at(-1), ml);
    assert.deepEqual(calibrationPoints(points.join(',')), points);
  }
  for (const invalid of [NaN, 0, -1, 600.5, 1001]) assert.throws(() => guidedPoints(invalid));
  for (const text of ['200,1000','0,200,200,1000','0,1001','0,no,1000','0,0']) assert.throws(()=>calibrationPoints(text));
});
test('motion alignment stores a median gravity reference without requiring a dominant axis', () => {
  const samples = Array.from({ length: 10 }, (_, index) => ({
    x: 630 + (index % 2 ? 18 : -18), y: -590 + (index % 2 ? 12 : -12), z: 510 + (index % 2 ? 16 : -16), receivedAt: 1000 + index * 100,
  }));
  assert.deepEqual(motionAlignment(samples, 2000), { x: 630, y: -590, z: 510 });
  assert.throws(() => motionAlignment(samples, 3000), /Beschleunigungsdaten fehlen/);
  assert.throws(() => motionAlignment(samples.map(sample => ({ ...sample, x: 3000 })), 2000), /Sensorbereich/);
});
test('CSV quotes user labels, protects spreadsheet formulas and limits memory', () => {
  const csv=toCsv([{session:'=HYPERLINK("x")',delta:-12,empty:null}]);
  assert.match(csv, /'=HYPERLINK/); assert.match(csv, /"-12"/); assert.match(csv, /""/);
  const recorder=createRecorder(); recorder.start();
  for (let i=0;i<MAX_SAMPLES;i++) assert.equal(recorder.add({channel:0}),true);
  assert.equal(recorder.add({channel:0}),false); assert.equal(recorder.active,false); assert.equal(recorder.count,MAX_SAMPLES);
});
test('TXT protocol export includes status and firmware entries with timestamps', () => {
  const text=toTextLog([
    {timestamp:'2026-12-06T09:00:00.000Z',source:'Status',tone:'success',message:'Verbunden.'},
    {timestamp:'2026-12-06T09:00:01.000Z',source:'Flasche',tone:'',message:'STATUS READY'},
  ],'2026-12-06T09:01:00.000Z');
  assert.match(text,/Exportiert: 2026-12-06T09:01:00.000Z/);
  assert.match(text,/2026-12-06T09:00:00.000Z \[Status\] \[success\] Verbunden\./);
  assert.match(text,/2026-12-06T09:00:01.000Z \[Flasche\] STATUS READY/);
});
test('protocol retention spans 24 hours and TXT export is not capped at 100 entries', () => {
  const timestamp=Date.now(), entries=Array.from({length:125},(_,index)=>({
    timestamp:new Date(timestamp-index*1000).toISOString(),
    source:'Flasche',message:`STATUS ${index}`,tone:'',
  }));
  assert.equal(PROTOCOL_PAGE_SIZE,500);
  assert.equal(isProtocolEntryRecent(timestamp-PROTOCOL_RETENTION_MS+1,timestamp),true);
  assert.equal(isProtocolEntryRecent(timestamp-PROTOCOL_RETENTION_MS-1,timestamp),false);
  const text=toTextLog(entries);
  assert.match(text,/Einträge: 125/);
  assert.match(text,/STATUS 124/);
});
test('protocol store rejects invalid entries before attempting persistence', async () => {
  const store=createProtocolLogStore(null,null);
  await assert.rejects(store.append({message:'malformed'}),/Ungültiger Protokolleintrag/);
});
