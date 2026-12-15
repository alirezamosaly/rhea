import test from 'node:test';
import assert from 'node:assert/strict';
import { LIGHT_PATTERNS, lightCommand } from '../assets/js/ble/lights.js';
import { parseFirmwareMessage as parse, BLE_PROTOCOL } from '../assets/js/ble/protocol.js';
import { expectedReply } from '../assets/js/ble/commands.js';

const profile = { pattern:'SOLID',primary:'#abcdef',secondary:'#123456',brightness:'255',speed:'255',direction:'0',progress:'100' };

test('all patterns fit the firmware limit in both independent profiles and match confirmations', () => {
  for (const target of ['BASE','REMIND']) for (const pattern of LIGHT_PATTERNS) {
    const command=lightCommand(target,{ ...profile,pattern });
    assert.ok(command.length<=BLE_PROTOCOL.maxCommandBytes);
    assert.equal(expectedReply(command,parse(`OK LED ${target}`)),true);
    assert.equal(expectedReply(command,parse(`OK LED ${target==='BASE' ? 'REMIND' : 'BASE'}`)),false);
    assert.ok(command.endsWith(pattern==='PROGRESS' ? ' 100' : ' 0'));
  }
  for (const [command,reply] of [['LED MODE CONTINUOUS','OK LED MODE'],['LED MODE REMINDERS','OK LED MODE'],['LED TOUCH 1','OK LED TOUCH']]) {
    assert.equal(expectedReply(command,parse(reply)),true);
  }
});

test('status restores mode, sensor feedback and both full profiles within 20-byte packets', () => {
  assert.equal(parse('LED CONFIG 1').type,'light-capability');
  assert.equal(parse('LED MODE CONTINUOUS').mode,'CONTINUOUS');
  assert.equal(parse('LED TOUCH 0').enabled,false);
  assert.deepEqual(parse('LS T FF0000 64'),{type:'sensor-light',target:'T',color:'#FF0000',brightness:'64',text:'LS T FF0000 64'});
  assert.equal(expectedReply('LED TCLR FF0000 64',parse('OK LED TCLR')),true);
  assert.equal(expectedReply('LED HCLR 00FF00 64',parse('OK LED HCLR')),true);
  assert.deepEqual(parse('LX R 7 255 255 0 100').profile,{ pattern:'PROGRESS',brightness:'255',speed:'255',direction:'0',progress:'100' });
  assert.deepEqual(parse('LC B abcdef 123456').profile,{ primary:'#abcdef',secondary:'#123456' });
  for (const text of ['LX R 8 30 100 1 0','LX B 1 256 100 1 0','LX R 1 30 0 1 0','LX R 1 30 100 1 101','LED MODE UNKNOWN','LED TOUCH 2','LC B zzzzzz 000000']) {
    assert.equal(parse(text).type,'invalid',text);
  }
});

test('invalid light drafts cannot emit partial or injected commands', () => {
  for (const changes of [{pattern:'UNKNOWN'},{primary:'#abc'},{secondary:'#000000\n'},{brightness:'256'},{speed:'0'},{direction:'2'},{progress:'101'},{brightness:'NaN'},{progress:'1.5'},{progress:''}]) {
    assert.throws(()=>lightCommand('BASE',{ ...profile,...changes }),/Ungültige/);
  }
  assert.throws(()=>lightCommand('OFF',profile));
});
