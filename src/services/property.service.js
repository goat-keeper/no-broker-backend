import { randomUUID } from "node:crypto";
import { ENV } from "../config/env.js";
import cloudinary from "../lib/cloudinary.js";
import Property from "../models/property.model.js";
import User from "../models/user.model.js";
import {
  buildPropertySearch,
  parsePagination,
} from "./property-query.js";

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
const PROPERTY_STATUSES = ["available", "rented", "sold", "inactive"];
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
      ownerAvatar: user.profileImage || null,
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

export async function searchProperties(query) {
  const { filter, sort, page, limit, skip } = buildPropertySearch(query);
  // Apply pagination in MongoDB so the API never sends the full marketplace to the client.
  const [properties, total] = await Promise.all([
    Property.find(filter)
      .select("-ownerId")
      .sort(sort)
      .skip(skip)
      .limit(limit)
      .lean(),
    Property.countDocuments(filter),
  ]);

  return {
    properties,
    pagination: createPagination(page, limit, total),
  };
}

export async function getPublicPropertyById(propertyId) {
  const property = await Property.findOne({
    id: propertyId,
    status: "available",
    ownerId: { $exists: true, $ne: null },
  })
    .select("-ownerId")
    .lean();
  if (!property) {
    throw createError(404, "Property not found.");
  }
  return property;
}

export async function getSimilarProperties(propertyId, limit = 4) {
  const property = await Property.findOne({
    id: propertyId,
    status: "available",
    ownerId: { $exists: true, $ne: null },
  }).select("id listingType city");
  if (!property) {
    throw createError(404, "Property not found.");
  }

  return Property.find({
    id: { $ne: propertyId },
    listingType: property.listingType,
    city: property.city,
    status: "available",
    ownerId: { $exists: true, $ne: null },
  })
    .select("-ownerId")
    .sort({ listedDate: -1, _id: -1 })
    .limit(limit)
    .lean();
}

export async function getPropertiesByOwner(userId, query) {
  const { page, limit, skip } = parsePagination(query, 6);
  // The owner predicate always comes from the authenticated user, never from query input.
  const ownerFilter = { ownerId: userId };
  const [properties, total] = await Promise.all([
    Property.find(ownerFilter)
      .sort({ listedDate: -1, _id: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Property.countDocuments(ownerFilter),
  ]);

  return {
    properties,
    pagination: createPagination(page, limit, total),
  };
}

export async function getOwnedPropertyById(userId, propertyId) {
  const property = await Property.findOne({
    id: propertyId,
    ownerId: userId,
  }).lean();
  if (!property) {
    throw createError(404, "Property not found.");
  }
  return property;
}

export async function updateOwnedProperty(userId, propertyId, updates) {
  if (!updates || typeof updates !== "object" || Array.isArray(updates)) {
    throw createError(400, "Provide property fields to update.");
  }

  const allowedFields = ["title", "price", "address", "description"];
  const cleanUpdates = {};
  const maximumLengths = {
    title: 150,
    address: 300,
    description: 5000,
  };

  for (const field of allowedFields) {
    if (updates[field] === undefined) continue;

    if (field === "price") {
      if (
        (typeof updates.price !== "number" && typeof updates.price !== "string") ||
        String(updates.price).trim() === ""
      ) {
        throw createError(400, "Price must be a number greater than zero.");
      }
      const price = Number(updates.price);
      if (!Number.isFinite(price) || price <= 0) {
        throw createError(400, "Price must be a number greater than zero.");
      }
      cleanUpdates.price = price;
      continue;
    }

    if (typeof updates[field] !== "string" || !updates[field].trim()) {
      throw createError(400, `${field} is required.`);
    }
    const value = updates[field].trim();
    if (value.length > maximumLengths[field]) {
      throw createError(400, `${field} cannot exceed ${maximumLengths[field]} characters.`);
    }
    cleanUpdates[field] = value;
  }

  if (Object.keys(cleanUpdates).length === 0) {
    throw createError(400, "Provide at least one property field to update.");
  }
  const property = await Property.findOneAndUpdate(
    // Include ownerId in the update predicate to prevent cross-account edits.
    { id: propertyId, ownerId: userId },
    { $set: cleanUpdates },
    { new: true, runValidators: true }
  );
  if (!property) {
    throw createError(404, "Property not found.");
  }
  return property;
}

export async function updateOwnedPropertyStatus(userId, propertyId, status) {
  if (!PROPERTY_STATUSES.includes(status)) {
    throw createError(400, "Choose a valid property status.");
  }

  const property = await Property.findOne({
    id: propertyId,
    ownerId: userId,
  });
  if (!property) {
    throw createError(404, "Property not found.");
  }

  if (
    (status === "rented" && property.listingType !== "rent") ||
    (status === "sold" && property.listingType !== "sale")
  ) {
    throw createError(400, "That status does not match the listing type.");
  }

  property.status = status;
  await property.save();
  return property;
}

export async function removeOwnedProperty(userId, propertyId) {
  // Keep the record for favorites and enquiries, but hide it from public search.
  const property = await Property.findOneAndUpdate(
    { id: propertyId, ownerId: userId },
    { $set: { status: "inactive" } },
    { new: true }
  );
  if (!property) {
    throw createError(404, "Property not found.");
  }
  return property;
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

function createPagination(page, limit, total) {
  return {
    page,
    limit,
    total,
    totalPages: Math.ceil(total / limit),
  };
}