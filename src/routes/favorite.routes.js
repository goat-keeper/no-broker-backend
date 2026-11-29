import { Router } from "express";
import {
  createFavorite,
  deleteFavorite,
  getFavorites,
} from "../controllers/favorite.controller.js";
import { asyncHandler } from "../lib/Asynchandler.js";
import { protectRoute } from "../middlewares/auth.middleware.js";

const favoriteRouter = Router();

favoriteRouter.use(protectRoute);
favoriteRouter.get("/", asyncHandler(getFavorites));
favoriteRouter.post("/:propertyId", asyncHandler(createFavorite));
favoriteRouter.delete("/:propertyId", asyncHandler(deleteFavorite));

export default favoriteRouter;
