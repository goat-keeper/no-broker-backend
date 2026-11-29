import { Router } from "express";
import {
  createProperty,
  getMyProperties,
} from "../controllers/property.controller.js";
import { asyncHandler } from "../lib/Asynchandler.js";
import { protectRoute } from "../middlewares/auth.middleware.js";
import {
  upload,
  validatePropertyImages,
} from "../middlewares/multer.middleware.js";

const propertyRouter = Router();

propertyRouter.get("/mine", protectRoute, asyncHandler(getMyProperties));
propertyRouter.post(
  "/",
  protectRoute,
  upload.array("images", 10),
  validatePropertyImages,
  asyncHandler(createProperty)
);

export default propertyRouter;
