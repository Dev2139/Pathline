import mongoose, { Schema, type Document } from 'mongoose';

export interface ICity extends Document {
  name: string;
  slug: string;
  state: string;
  aliases: string[];
  landmarkName: string;
  landmarkIconKey: string;
  isPopular: boolean;
  isActive: boolean;
  displayOrder: number;
}

const citySchema = new Schema<ICity>(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    state: { type: String, required: true, trim: true },
    aliases: { type: [String], default: [] },
    landmarkName: { type: String, required: true },
    landmarkIconKey: { type: String, required: true },
    isPopular: { type: Boolean, default: false },
    isActive: { type: Boolean, default: true },
    displayOrder: { type: Number, default: 100 },
  },
  { timestamps: true },
);

citySchema.index({ isActive: 1, isPopular: 1, displayOrder: 1 });

export const CityModel = mongoose.model<ICity>('City', citySchema);

export interface IServiceArea extends Document {
  cityId?: mongoose.Types.ObjectId;
  citySlug?: string;
  cityName?: string;
  state?: string;
  locality?: string;
  areaName?: string;
  pincode: string;
  isActive: boolean;
  homeCollectionAvailable: boolean;
  isServiceable?: boolean;
}

const serviceAreaSchema = new Schema<IServiceArea>(
  {
    cityId: { type: Schema.Types.ObjectId, ref: 'City', index: true },
    citySlug: { type: String, trim: true, lowercase: true },
    cityName: { type: String, trim: true },
    state: { type: String, trim: true },
    locality: { type: String, trim: true },
    areaName: { type: String, trim: true },
    pincode: { type: String, required: true, trim: true, index: true },
    isActive: { type: Boolean, default: true },
    homeCollectionAvailable: { type: Boolean, default: true },
    isServiceable: { type: Boolean, default: true },
  },
  { timestamps: true },
);

serviceAreaSchema.index({ cityId: 1, pincode: 1 }, { unique: true });

export const ServiceAreaModel = mongoose.model<IServiceArea>('ServiceArea', serviceAreaSchema);
