type WaitlistBooking = {status:string;offered_slot_id:string|null;patient_user_id?:string|null;slot_time:string|null};
export function canBookOwnWaitlist(role:string,userId:string|undefined,row:WaitlistBooking) {
  return role==='user' && Boolean(userId) && row.patient_user_id===userId && row.status==='confirmed' && Boolean(row.offered_slot_id)
    && Boolean(row.slot_time) && Date.parse(row.slot_time!)>Date.now();
}
export function followupRegistrationDate(date:string,today:string) {return date.slice(0,10)<today ? today : date.slice(0,10);}
