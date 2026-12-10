import test from 'node:test';
import assert from 'node:assert/strict';
import {canBookOwnWaitlist, followupRegistrationDate} from './clinicPatientWorkflows.ts';

const row = {status:'confirmed',offered_slot_id:'slot',patient_user_id:'self',slot_time:'2099-12-12T00:00:00Z'};
test('normal booking is available only for the linked account of the patient',()=>{
  assert.equal(canBookOwnWaitlist('user','self',row),true);
  assert.equal(canBookOwnWaitlist('user','representative',row),false);
  assert.equal(canBookOwnWaitlist('user','self',{...row,patient_user_id:null}),false);
  assert.equal(canBookOwnWaitlist('user','self',{...row,patient_user_id:undefined}),false);
  assert.equal(canBookOwnWaitlist('admin','self',row),false);
});
test('an expired or cancelled waitlist offer never opens payment booking',()=>{
  assert.equal(canBookOwnWaitlist('user','self',{...row,slot_time:'2000-01-01T00:00:00Z'}),false);
  assert.equal(canBookOwnWaitlist('user','self',{...row,status:'cancelled'}),false);
  assert.equal(canBookOwnWaitlist('user','self',{...row,offered_slot_id:null}),false);
});
test('past followups prefill an explicitly reviewable current date instead of an invalid past date',()=>{
  assert.equal(followupRegistrationDate('2026-01-01','2026-12-11'),'2026-12-11');
  assert.equal(followupRegistrationDate('2026-12-15','2026-12-11'),'2026-12-15');
});
