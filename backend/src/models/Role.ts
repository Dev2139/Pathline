import mongoose, { Schema, type Document } from 'mongoose';

export interface IRole extends Document {
  code: string;
  name: string;
  description: string;
  portal: 'admin' | 'super-admin';
  permissions: string[];
  isSystem: boolean;
}

const roleSchema = new Schema<IRole>(
  {
    code: { type: String, required: true, unique: true, uppercase: true, trim: true },
    name: { type: String, required: true, trim: true },
    description: { type: String, default: '' },
    portal: { type: String, enum: ['admin', 'super-admin'], required: true },
    permissions: { type: [String], default: [] },
    isSystem: { type: Boolean, default: false },
  },
  { timestamps: true },
);

export const RoleModel = mongoose.model<IRole>('Role', roleSchema);
