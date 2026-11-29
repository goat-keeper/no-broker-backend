import mongoose from "mongoose";
import { MOCK_PROPERTIES } from "../frontend/src/data/properties.js";
import { connectDatabase } from "./src/config/db.js";
import Property from "./src/models/property.model.js";

try {
  await connectDatabase();

  const result = await Property.bulkWrite(
    MOCK_PROPERTIES.map((property) => ({
      updateOne: {
        filter: { id: property.id },
        update: { $set: property },
        upsert: true,
      },
    }))
  );

  console.log(
    `Seeded ${MOCK_PROPERTIES.length} properties (${result.upsertedCount} inserted, ${result.modifiedCount} updated).`
  );
} catch (error) {
  console.error("Failed to seed properties:", error);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
