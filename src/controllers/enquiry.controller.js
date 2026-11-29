import {
  createPropertyEnquiry,
  getUserEnquiries,
  updateReceivedEnquiryStatus,
} from "../services/enquiry.service.js";

export async function createEnquiry(req, res) {
  const enquiry = await createPropertyEnquiry(req.user.userId, req.body);
  return res.status(201).json({ enquiry });
}

export async function listEnquiries(req, res) {
  const direction = req.query.direction || "received";
  const result = await getUserEnquiries(req.user.userId, direction, req.query);
  return res.status(200).json(result);
}

export async function updateEnquiryStatus(req, res) {
  const enquiry = await updateReceivedEnquiryStatus(
    req.user.userId,
    req.params.enquiryId,
    req.body.status
  );
  return res.status(200).json({ enquiry });
}
