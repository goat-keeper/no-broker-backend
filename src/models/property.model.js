import mongoose from "mongoose";

const listingTypes = ["rent", "sale"];
const propertyTypes = [
  "Apartment",
  "Independent House",
  "Villa",
  "Room",
  "PG",
  "Plot",
];
const furnishingTypes = [
  "Fully Furnished",
  "Semi Furnished",
  "Unfurnished",
];

const propertySchema = new mongoose.Schema({
  // The client supplies this identifier when creating a property.
  id: {
    type: String,
    required: [true, "Property ID is required"],
    trim: true,
    unique: true,
  },
  ownerId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
  },
  listingType: {
    type: String,
    required: [true, "Listing type is required"],
    enum: listingTypes,
  },
  title: {
    type: String,
    required: [true, "Property title is required"],
    trim: true,
  },
  propertyType: {
    type: String,
    required: [true, "Property type is required"],
    enum: propertyTypes,
  },
  city: {
    type: String,
    required: [true, "City is required"],
    trim: true,
  },
  locality: {
    type: String,
    required: [true, "Locality is required"],
    trim: true,
  },
  address: {
    type: String,
    required: [true, "Address is required"],
    trim: true,
  },
  pincode: {
    type: String,
    required: [true, "Pincode is required"],
    trim: true,
  },
  bedrooms: {
    type: Number,
    required: [true, "Bedroom count is required"],
    min: 0,
  },
  bathrooms: {
    type: Number,
    required: [true, "Bathroom count is required"],
    min: 0,
  },
  area: {
    type: Number,
    required: [true, "Property area is required"],
    min: 0,
  },
  furnishing: {
    type: String,
    required: [true, "Furnishing type is required"],
    enum: furnishingTypes,
  },
  description: {
    type: String,
    required: [true, "Property description is required"],
    trim: true,
  },
  amenities: {
    type: [String],
    required: true,
    default: [],
  },
  images: {
    type: [String],
    required: true,
    default: [],
  },
  coverImage: {
    type: String,
    required: [true, "Cover image is required"],
    trim: true,
  },
  price: {
    type: Number,
    required: [true, "Property price is required"],
    min: 0,
  },
  securityDeposit: {
    type: Number,
    min: 0,
  },
  availableFrom: {
    type: String,
    trim: true,
  },
  possessionStatus: {
    type: String,
    trim: true,
  },
  status: {
    type: String,
    required: [true, "Property status is required"],
    default: "available",
    trim: true,
  },
  ownerName: {
    type: String,
    required: [true, "Owner name is required"],
    trim: true,
  },
  ownerPhone: {
    type: String,
    trim: true,
  },
  ownerAvatar: {
    type: String,
    required: [true, "Owner avatar is required"],
    trim: true,
  },
  listedDate: {
    type: String,
    required: [true, "Listing date is required"],
    trim: true,
  },
  enquiryCount: {
    type: Number,
    required: true,
    default: 0,
    min: 0,
  },
  lat: {
    type: Number,
    min: -90,
    max: 90,
  },
  lng: {
    type: Number,
    min: -180,
    max: 180,
  },
});

const Property = mongoose.model("Property", propertySchema);

export default Property;
