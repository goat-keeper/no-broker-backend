import { Router } from "express";
import {
  createProperty,
  deleteMyProperty,
  getMyProperty,
  getMyProperties,
  getProperty,
  getSimilarProperties,
  searchProperties,
  updateMyProperty,
  updateMyPropertyStatus,
} from "../controllers/property.controller.js";
import { asyncHandler } from "../lib/Asynchandler.js";
import { protectRoute } from "../middlewares/auth.middleware.js";
import {
  upload,
  validatePropertyImages,
} from "../middlewares/multer.middleware.js";

const propertyRouter = Router();

propertyRouter.get("/mine", protectRoute, asyncHandler(getMyProperties));
propertyRouter.get("/mine/:propertyId", protectRoute, asyncHandler(getMyProperty));
propertyRouter.get("/", asyncHandler(searchProperties));
propertyRouter.post(
  "/",
  protectRoute,
  upload.array("images", 10),
  validatePropertyImages,
  asyncHandler(createProperty)
);
propertyRouter.get("/:propertyId/similar", asyncHandler(getSimilarProperties));
propertyRouter.get("/:propertyId", asyncHandler(getProperty));
propertyRouter.patch(
  "/:propertyId/status",
  protectRoute,
  asyncHandler(updateMyPropertyStatus)
);
propertyRouter.patch("/:propertyId", protectRoute, asyncHandler(updateMyProperty));
propertyRouter.delete("/:propertyId", protectRoute, asyncHandler(deleteMyProperty));

export default propertyRouter;
