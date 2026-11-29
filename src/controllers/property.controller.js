import {
  createProperty as createPropertyRecord,
  getOwnedPropertyById,
  getPropertiesByOwner,
  getPublicPropertyById,
  getSimilarProperties as getSimilarPropertyRecords,
  removeOwnedProperty,
  searchProperties as searchPublicProperties,
  updateOwnedProperty,
  updateOwnedPropertyStatus,
} from "../services/property.service.js";

export async function createProperty(req, res) {
  const property = await createPropertyRecord(
    req.user.userId,
    req.body,
    req.files
  );
  return res.status(201).json({ property });
}

export async function getMyProperties(req, res) {
  const result = await getPropertiesByOwner(req.user.userId, req.query);
  return res.status(200).json(result);
}

export async function searchProperties(req, res) {
  const result = await searchPublicProperties(req.query);
  return res.status(200).json(result);
}

export async function getProperty(req, res) {
  const property = await getPublicPropertyById(req.params.propertyId);
  return res.status(200).json({ property });
}

export async function getSimilarProperties(req, res) {
  const properties = await getSimilarPropertyRecords(req.params.propertyId);
  return res.status(200).json({ properties });
}

export async function getMyProperty(req, res) {
  const property = await getOwnedPropertyById(
    req.user.userId,
    req.params.propertyId
  );
  return res.status(200).json({ property });
}

export async function updateMyProperty(req, res) {
  const property = await updateOwnedProperty(
    req.user.userId,
    req.params.propertyId,
    req.body
  );
  return res.status(200).json({ property });
}

export async function updateMyPropertyStatus(req, res) {
  const property = await updateOwnedPropertyStatus(
    req.user.userId,
    req.params.propertyId,
    req.body.status
  );
  return res.status(200).json({ property });
}

export async function deleteMyProperty(req, res) {
  const property = await removeOwnedProperty(
    req.user.userId,
    req.params.propertyId
  );
  return res.status(200).json({ property });
}
