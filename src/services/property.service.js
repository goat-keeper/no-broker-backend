import { randomUUID } from "node:crypto";
import { ENV } from "../config/env.js";
import cloudinary from "../lib/cloudinary.js";
import Property from "../models/property.model.js";
import User from "../models/user.model.js";

const LISTING_TYPES = ["rent", "sale"];
const PROPERTY_TYPES = [
  "Apartment",
  "Independent House",
  "Villa",
  "Room",
  "PG",
  "Plot",
];
const FURNISHING_TYPES = [
  "Fully Furnished",
  "Semi Furnished",
  "Unfurnished",
];
const CLOUDINARY_ENV_KEYS = [
  "CLOUDINARY_CLOUD_NAME",
  "CLOUDINARY_API_KEY",
  "CLOUDINARY_API_SECRET",
];

export async function createProperty(userId, body, files = []) {
  const user = await User.findById(userId);
  if (!user) {
    throw createError(404, "User not found");
  }

  const listingType = requireText(body, "listingType", "Listing type");
  const title = requireText(body, "title", "Property title");
  const propertyType = requireText(body, "propertyType", "Property type");
  const city = requireText(body, "city", "City");
  const locality = requireText(body, "locality", "Locality");
  const address = requireText(body, "address", "Full address");
  const pincode = requireText(body, "pincode", "Pincode");
  const furnishing = requireText(body, "furnishing", "Furnishing status");
  const description = requireText(body, "description", "Description");
  const bedrooms = requireNumber(body, "bedrooms", "Bedrooms", 0, true);
  const bathrooms = requireNumber(body, "bathrooms", "Bathrooms", 0, true);
  const area = requireNumber(body, "area", "Area", Number.EPSILON, false);
  const price = requireNumber(
    body,
    "price",
    listingType === "rent" ? "Monthly rent" : "Sale price",
    Number.EPSILON,
    false
  );
  const securityDeposit = listingType === "rent"
    ? requireNumber(body, "securityDeposit", "Security deposit", 0, false)
    : undefined;

  if (!LISTING_TYPES.includes(listingType)) {
    throw createError(400, "Choose a valid listing type.");
  }
  if (!PROPERTY_TYPES.includes(propertyType)) {
    throw createError(400, "Choose a valid property type.");
  }
  if (!FURNISHING_TYPES.includes(furnishing)) {
    throw createError(400, "Choose a valid furnishing status.");
  }
  if (!/^\d{6}$/.test(pincode)) {
    throw createError(400, "Pincode must contain exactly 6 digits.");
  }

  const amenities = parseAmenities(body.amenities);
  if (amenities.length === 0) {
    throw createError(400, "Select at least one available amenity.");
  }
  if (files.length === 0 || files.length > 10) {
    throw createError(400, "Upload between 1 and 10 property photos.");
  }

  const coverIndex = body.coverIndex === undefined ? 0 : Number(body.coverIndex);
  if (!Number.isInteger(coverIndex) || coverIndex < 0 || coverIndex >= files.length) {
    throw createError(400, "Choose a valid cover photo.");
  }

  assertCloudinaryConfigured();
  const uploadedImages = [];

  try {
    for (const file of files) {
      uploadedImages.push(await uploadPropertyImage(file.buffer));
    }

    const images = uploadedImages.map(image => image.secureUrl);
    const property = new Property({
      id: randomUUID(),
      ownerId: user._id,
      listingType,
      title,
      propertyType,
      city,
      locality,
      address,
      pincode,
      bedrooms,
      bathrooms,
      area,
      furnishing,
      description,
      amenities,
      images,
      coverImage: images[coverIndex],
      price,
      ...(securityDeposit !== undefined ? { securityDeposit } : {}),
      ...(body.availableFrom?.trim()
        ? { availableFrom: body.availableFrom.trim() }
        : {}),
      ...(listingType === "sale" && body.possessionStatus?.trim()
        ? { possessionStatus: body.possessionStatus.trim() }
        : {}),
      status: "available",
      ownerName: user.fullname,
      ownerPhone: user.phoneNumber,
      ownerAvatar: user.profileImage || images[coverIndex],
      listedDate: new Date().toISOString().slice(0, 10),
      enquiryCount: 0,
    });

    await property.save();
    return property;
  } catch (error) {
    await Promise.allSettled(
      uploadedImages.map(image => cloudinary.uploader.destroy(image.publicId))
    );
    throw error;
  }
}

export async function getPropertiesByOwner(userId) {
  return Property.find({ ownerId: userId }).sort({ listedDate: -1 });
}

function parseAmenities(value) {
  let amenities = value;
  if (typeof value === "string") {
    try {
      amenities = JSON.parse(value);
    } catch {
      throw createError(400, "Amenities must be a valid list.");
    }
  }

  if (!Array.isArray(amenities) || amenities.some(item => typeof item !== "string")) {
    throw createError(400, "Amenities must be a valid list.");
  }

  return amenities.map(item => item.trim()).filter(Boolean);
}

function requireText(body, field, label) {
  const value = typeof body[field] === "string" ? body[field].trim() : "";
  if (!value) {
    throw createError(400, `${label} is required.`);
  }
  return value;
}

function requireNumber(body, field, label, min, integer) {
  const rawValue = body[field];
  if (rawValue === undefined || rawValue === null || String(rawValue).trim() === "") {
    throw createError(400, `${label} is required.`);
  }

  const value = Number(rawValue);
  if (
    !Number.isFinite(value) ||
    value < min ||
    (integer && !Number.isInteger(value))
  ) {
    throw createError(400, `${label} must be a valid number.`);
  }
  return value;
}

function assertCloudinaryConfigured() {
  const missingKeys = CLOUDINARY_ENV_KEYS.filter(key => !ENV[key]?.trim());
  if (missingKeys.length > 0) {
    throw createError(
      503,
      `Cloudinary is not configured. Set ${missingKeys.join(", ")} in the backend environment.`
    );
  }
}

function uploadPropertyImage(imageBuffer) {
  return new Promise((resolve, reject) => {
    cloudinary.uploader.upload_stream(
      {
        folder: "nobroker/property-images",
        resource_type: "image",
        allowed_formats: ["jpg", "jpeg", "png", "webp"],
      },
      (error, result) => {
        if (error) {
          const uploadError = createError(
            502,
            "Property photo upload failed. Please try again."
          );
          uploadError.cause = error;
          reject(uploadError);
          return;
        }

        if (!result?.secure_url || !result.public_id) {
          reject(createError(502, "Cloudinary did not return a valid property photo."));
          return;
        }

        resolve({ secureUrl: result.secure_url, publicId: result.public_id });
      }
    ).end(imageBuffer);
  });
}

function createError(statusCode, message) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}