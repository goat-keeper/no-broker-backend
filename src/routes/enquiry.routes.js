import { Router } from "express";
import {
  createEnquiry,
  listEnquiries,
  updateEnquiryStatus,
} from "../controllers/enquiry.controller.js";
import { asyncHandler } from "../lib/Asynchandler.js";
import { protectRoute } from "../middlewares/auth.middleware.js";

const enquiryRouter = Router();

enquiryRouter.use(protectRoute);
enquiryRouter.get("/", asyncHandler(listEnquiries));
enquiryRouter.post("/", asyncHandler(createEnquiry));
enquiryRouter.patch(
  "/:enquiryId/status",
  asyncHandler(updateEnquiryStatus)
);

export default enquiryRouter;
