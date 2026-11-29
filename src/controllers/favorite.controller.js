import {
  addFavorite,
  getUserFavorites,
  removeFavorite,
} from "../services/favorite.service.js";

export async function getFavorites(req, res) {
  const favorites = await getUserFavorites(req.user.userId);
  return res.status(200).json({ favorites });
}

export async function createFavorite(req, res) {
  const favorite = await addFavorite(req.user.userId, req.params.propertyId);
  return res.status(201).json({ favorite });
}

export async function deleteFavorite(req, res) {
  await removeFavorite(req.user.userId, req.params.propertyId);
  return res.status(204).send();
}
