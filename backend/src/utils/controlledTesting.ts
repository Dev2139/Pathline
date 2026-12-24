import mongoose from 'mongoose';
import {env} from '../config/env.js';

// Test eligibility is limited to the disposable test tenant, never pathline_dev.
export function controlledTenant() {
  const connection=mongoose.connection;
  return env.NODE_ENV==='test' && !process.env.VERCEL &&
    process.env.PATHLINE_CONTROLLED_TEST==='1' &&
    connection.host==='127.0.0.1' && /^pathline_test_\d+$/.test(connection.name) &&
    connection.readyState===1 && env.MONGO_URI==='mongodb://127.0.0.1:'+connection.port+'/'+connection.name+'?replicaSet=rsTest';
}
export function testCollector(agent:{controlledTestOnly?:boolean}|null|undefined) {
  return controlledTenant() && agent?.controlledTestOnly===true;
}
export function collectorFilter() {
  const professional={kycVerified:true,qualification:{$regex:/\S/}};
  return controlledTenant()?{$or:[professional,{controlledTestOnly:true}]}:professional;
}
