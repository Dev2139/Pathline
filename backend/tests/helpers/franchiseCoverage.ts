import mongoose from 'mongoose';
import {LaboratoryModel} from '../../src/models/Partner.js';
import {ServiceAreaModel} from '../../src/models/Location.js';
import {UserModel} from '../../src/models/User.js';

// The workbook contains PINs, but does not provision a receiving branch.
export async function prepareFranchiseCoverage(){
 const db=mongoose.connection;
 if(db.host!=='127.0.0.1'||!/^pathline_test_\d+$/.test(db.name))throw Error('Run catalogue tests in a named local test database');

 const area=await ServiceAreaModel.findOne({state:'Uttarakhand',cityName:'Haldwani',isActive:true,isServiceable:{$ne:false}}).lean();
 if(!area)throw Error('Import the franchise workbook into the test database first');
 // The workbook admin must own the fixture branch state in this disposable database.
 await UserModel.updateOne({email:'ops.admin@pathlinehealth.in'},{$set:{assignedStates:[area.state]}});
 await LaboratoryModel.collection.updateOne({laboratoryCode:'TEST-FRANCHISE'},{$set:{
 name:'Fixture franchise',laboratoryCode:'TEST-FRANCHISE',state:area.state,city:area.cityName,primaryPincode:area.pincode,pincodes:[area.pincode],businessModel:'FRANCHISE',isActive:true,verificationStatus:'APPROVED'
 }},{upsert:true});
 const lab=await LaboratoryModel.findOne({laboratoryCode:'TEST-FRANCHISE'}).lean();
 if(!lab)throw Error('Missing fixture branch');
 await UserModel.collection.updateOne({email:'lab.demo@pathlinehealth.in'},{$set:{laboratoryId:lab._id,laboratoryName:lab.name,assignedLaboratoryIds:[lab._id]}});

}
