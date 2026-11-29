import mongoose from "mongoose";
import Enquiry from "../models/enquiry.model.js";
import Property from "../models/property.model.js";
import { parsePagination } from "./property-query.js";

const ENQUIRY_STATUSES = ["new", "contacted", "closed"];
const PROPERTY_FIELDS = "id title city locality listingType price coverImage";

export async function createPropertyEnquiry(senderId, body) {
  const propertyId = requireText(body.propertyId, "Property");
  const senderName = requireText(body.name, "Name");
  const senderPhone = normalizePhone(body.phone);
  const message = requireText(body.message, "Message");

  if (senderName.length > 100) {
    throw createError(400, "Name cannot exceed 100 characters.");
  }
  if (message.length > 1000) {
    throw createError(400, "Message cannot exceed 1000 characters.");
  }

  const property = await Property.findOne({
    id: propertyId,
    status: "available",
  }).select("_id ownerId");
  if (!property) {
    throw createError(404, "This property is not available.");
  }
  // Resolve the recipient from the stored listing; clients cannot choose an owner.
  if (String(property.ownerId) === String(senderId)) {
    throw createError(400, "You cannot send an enquiry about your own property.");
  }
  if (!property.ownerId) {
    throw createError(409, "This property does not have an owner to contact.");
  }

  const enquiry = await Enquiry.create({
    property: property._id,
    senderId,
    ownerId: property.ownerId,
    senderName,
    senderPhone,
    message,
  });

  try {
    // Keep the listing counter in sync with persisted enquiries.
    const updatedProperty = await Property.findOneAndUpdate(
      { _id: property._id, status: "available" },
      { $inc: { enquiryCount: 1 } },
      { new: true }
    );
    if (!updatedProperty) {
      throw createError(409, "This property is no longer available.");
    }
  } catch (error) {
    await Enquiry.deleteOne({ _id: enquiry._id });
    throw error;
  }

  const saved = await Enquiry.findById(enquiry._id)
    .populate("property", PROPERTY_FIELDS)
    .lean();
  return toEnquiryResponse(saved);
}

export async function getUserEnquiries(userId, direction, query) {
  if (direction !== "received" && direction !== "sent") {
    throw createError(400, "Choose received or sent enquiries.");
  }
  const { page, limit, skip } = parsePagination(query, 10);
  const filter = direction === "received"
    ? { ownerId: userId }
    : { senderId: userId };

  if (query.status !== undefined) {
    if (typeof query.status !== "string" || !ENQUIRY_STATUSES.includes(query.status)) {
      throw createError(400, "Choose a valid enquiry status.");
    }
    filter.status = query.status;
  }

  const [records, total] = await Promise.all([
    Enquiry.find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .skip(skip)
      .limit(limit)
      .populate("property", PROPERTY_FIELDS)
      .lean(),
    Enquiry.countDocuments(filter),
  ]);

  return {
    enquiries: records.map(toEnquiryResponse),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  };
}

export async function updateReceivedEnquiryStatus(ownerId, enquiryId, status) {
  if (typeof status !== "string" || !ENQUIRY_STATUSES.includes(status)) {
    throw createError(400, "Choose a valid enquiry status.");
  }
  if (!mongoose.isValidObjectId(enquiryId)) {
    throw createError(400, "Enquiry ID is invalid.");
  }

  const record = await Enquiry.findOneAndUpdate(
    { _id: enquiryId, ownerId },
    { $set: { status } },
    { new: true, runValidators: true }
  )
    .populate("property", PROPERTY_FIELDS)
    .lean();

  if (!record) {
    throw createError(404, "Enquiry not found.");
  }
  return toEnquiryResponse(record);
}

function toEnquiryResponse(record) {
  const property = record.property;
  return {
    id: String(record._id),
    propertyId: property?.id ?? null,
    propertyTitle: property?.title ?? "Property no longer available",
    propertyCity: property?.city ?? "",
    propertyLocality: property?.locality ?? "",
    propertyImage: property?.coverImage ?? "",
    propertyType: property?.listingType ?? "",
    propertyPrice: property?.price ?? null,
    senderName: record.senderName,
    senderPhone: record.senderPhone,
    message: record.message,
    date: record.createdAt,
    status: record.status,
  };
}

function requireText(value, label) {
  if (typeof value !== "string" || !value.trim()) {
    throw createError(400, `${label} is required.`);
  }
  return value.trim();
}

function normalizePhone(value) {
  if (typeof value !== "string") {
    throw createError(400, "Phone number must contain 10 digits.");
  }
  let phone = value.replace(/\D/g, "");
  if (phone.length === 12 && phone.startsWith("91")) {
    phone = phone.slice(2);
  }
  if (!/^\d{10}$/.test(phone)) {
    throw createError(400, "Phone number must contain 10 digits.");
  }
  return phone;
}

function createError(statusCode, message) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}
