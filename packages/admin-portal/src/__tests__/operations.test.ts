import {expect,it} from 'vitest';
import {groupOrders,istDay} from '../utils/operations.js';
const row={
  _id:'1',bookingNumber:'1',customerName:'Synthetic',customerPhoneMasked:'XX',patientName:'Synthetic',
  state:'',city:'',pincode:'',addressSummary:'',laboratoryName:'',testsSummary:[],appointmentDate:'',appointmentSlot:'',
  status:'COMPLETED',paymentStatus:'PAID',paymentCollectedAt:'2026-01-01',totalPaise:1000,
  patients:[{patientId:'a',fullName:'Synthetic'}],
};
it('groups only linked patients and excludes cancelled, pending and refunded orders',()=>{
  const groups=groupOrders([row,{...row,status:'CANCELLED'},{...row,paymentStatus:'PENDING'},
    {...row,paymentStatus:'REFUNDED'},{...row,patients:[{patientId:'b',fullName:'Synthetic'}]}]);
  expect(groups).toHaveLength(2);
  expect(groups[0]?.orders).toHaveLength(4);
  expect(groups[0]?.totalSpentPaise).toBe(1000);
});
it('does not merge legacy records by masked phone',()=>{
  expect(groupOrders([{...row,patients:[]},{...row,_id:'2',patients:[]}])).toHaveLength(2);
});
it('rolls over at midnight in India',()=>{
  expect(istDay(new Date('2026-06-01T18:30:00Z'))).toBe('2026-06-02');
});
