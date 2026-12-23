import {escapeCsvCell} from './formatters.js';
import type {BookingRecord} from '../services/adminApi.js';

export const istDay=(date=new Date())=>new Date(date.getTime()+19800000).toISOString().slice(0,10);

export function groupOrders(rows:BookingRecord[]){
  const groups=new Map<string,{key:string;patientName:string;phoneMasked:string;city:string;pincode:string;orders:BookingRecord[];totalSpentPaise:number}>();
  for(const row of rows){
    const patients=row.patients?.length?row.patients:[{patientId:'unlinked-'+row._id,fullName:row.patientName}];
    for(const {patientId:key,fullName} of patients){
      const group=groups.get(key)??{key,patientName:fullName,phoneMasked:row.phone||row.customerPhoneMasked,city:row.city,pincode:row.pincode,orders:new Array<BookingRecord>(),totalSpentPaise:0};
      group.orders.push(row);
      if(patients.length===1 && row.paymentStatus==='PAID' && row.status!=='CANCELLED' && row.paymentCollectedAt)
        group.totalSpentPaise+=row.totalPaise;
      groups.set(key,group);
    }
  }
  return Array.from(groups.values());
}

export function downloadRows(name:string,rows:unknown[][],excel=false){
  const xml=(value:unknown)=>String(value??'').split('').filter(c=>c.charCodeAt(0)>=32||[9,10,13].includes(c.charCodeAt(0))).join('').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
  const data=excel?'<?xml version="1.0"?><?mso-application progid="Excel.Sheet"?><Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet"><Worksheet ss:Name="PATHLINE"><Table>'+rows.map(row=>'<Row>'+row.map(value=>'<Cell><Data ss:Type="String">'+xml(value)+'</Data></Cell>').join('')+'</Row>').join('')+'</Table></Worksheet></Workbook>':'\ufeff'+rows.map(row=>row.map(escapeCsvCell).join(',')).join('\r\n');
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([data],{type:excel?'application/vnd.ms-excel':'text/csv;charset=utf-8'}));
  a.download=name+(excel?'.xml':'.csv');a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
}
