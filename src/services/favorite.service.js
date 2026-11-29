import mongoose from "mongoose";
import Favorite from "../models/favorite.model.js";
import Property from "../models/property.model.js";

function createNotFoundError(message) {
  const error = new Error(message);
  error.statusCode = 404;
  return error;
}

async function findPropertyById(propertyId) {
  // Frontend properties use a public string ID; also accept MongoDB IDs for API clients.
  const query = mongoose.isValidObjectId(propertyId)
    ? { $or: [{ id: propertyId }, { _id: propertyId }] }
    : { id: propertyId };

  const property = await Property.findOne(query);
  if (!property || !property.ownerId) {
    throw createNotFoundError("Property not found");
  }

  return property;
}

export async function getUserFavorites(userId) {
  const favorites = await Favorite.find({ userId })
    .sort({ createdAt: -1 })
    .populate("property");

  return favorites
    .map((favorite) => favorite.property)
    .filter((property) => property?.ownerId);
}

export async function addFavorite(userId, propertyId) {
  const property = await findPropertyById(propertyId);
  const favorite = await Favorite.findOneAndUpdate(
    { userId, property: property._id },
    { $setOnInsert: { userId, property: property._id } },
    { new: true, upsert: true }
  );

  const savedFavorite = await favorite.populate("property");
  return savedFavorite.property;
}

export async function removeFavorite(userId, propertyId) {
  const property = await findPropertyById(propertyId);
  await Favorite.deleteOne({ userId, property: property._id });
}
