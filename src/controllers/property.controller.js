import {
  createProperty as createPropertyRecord,
  getPropertiesByOwner,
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
  const properties = await getPropertiesByOwner(req.user.userId);
  return res.status(200).json({ properties });
}
