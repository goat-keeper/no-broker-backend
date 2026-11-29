import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import { connectDatabase } from "./config/db.js";
import { ENV } from "./config/env.js";
import authRouter from "./routes/auth.routes.js";
import enquiryRouter from "./routes/enquiry.routes.js";
import favoriteRouter from "./routes/favorite.routes.js";
import propertyRouter from "./routes/property.routes.js";

const app = express();
const port = ENV.PORT;
const allowedFrontendOrigins = [
	ENV.FRONTEND_URL,
	"https://no-broker-frontend.adilsk162017.workers.dev", // Deployed frontend URL.
];

app.use(cors({ origin: allowedFrontendOrigins, credentials: true }));
app.use(express.json());
app.use(cookieParser());
app.get("/api/health", (req, res) => {
	res.status(200).json({ status: "ok" });
});
app.use("/api/auth", authRouter);
app.use("/api/enquiries", enquiryRouter);
app.use("/api/favorites", favoriteRouter);
app.use("/api/properties", propertyRouter);

app.use((error, req, res, next) => {
	if (error.name === "MulterError") {
		const isFileTooLarge = error.code === "LIMIT_FILE_SIZE";
		const isTooManyFiles = error.code === "LIMIT_UNEXPECTED_FILE";
		return res.status(isFileTooLarge ? 413 : 400).json({
			message: isFileTooLarge
				? "Each uploaded image must be 5MB or smaller."
				: isTooManyFiles
					? "You can upload a maximum of 10 property photos."
					: "Invalid image upload.",
		});
	}

	if (error.code === 11000) {
		const field = Object.keys(error.keyPattern)[0];
		return res.status(409).json({ message: `${field} already exists` });
	}

	if (error.name === "ValidationError") {
		return res.status(400).json({
			message: Object.values(error.errors).map(({ message }) => message),
		});
	}

	const statusCode = error.statusCode || 500;
	return res.status(statusCode).json({
		message: statusCode === 500 ? "Internal server error" : error.message,
	});
});

connectDatabase()
	.then(() => {
		app.listen(port, () => {
			console.log(`Server running on port ${port}`);
		});
	})
	.catch((error) => {
		console.error("Failed to connect to MongoDB", error.message);
		process.exit(1);
	});
