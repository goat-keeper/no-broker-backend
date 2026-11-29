const LISTING_TYPES = ["rent", "sale"];
const PROPERTY_TYPES = [
  "Apartment",
  "Independent House",
  "Villa",
  "Room",
  "PG",
  "Plot",
];
const FURNISHING_TYPES = [
  "Fully Furnished",
  "Semi Furnished",
  "Unfurnished",
];

export const DEFAULT_PAGE_SIZE = 12;
export const MAX_PAGE_SIZE = 50;

// Keep search criteria, sort order, and page bounds in one validated server-side query.
export function parsePagination(query = {}, defaultLimit = DEFAULT_PAGE_SIZE) {
  const page = parsePositiveInteger(query.page, "page", 1);
  const limit = parsePositiveInteger(query.limit, "limit", defaultLimit);

  if (limit > MAX_PAGE_SIZE) {
    throw createError(400, `Page size cannot exceed ${MAX_PAGE_SIZE}.`);
  }

  const skip = (page - 1) * limit;
  if (!Number.isSafeInteger(skip)) {
    throw createError(400, "Requested page is outside the supported range.");
  }
  return { page, limit, skip };
}

export function buildPropertySearch(query = {}) {
  const { page, limit, skip } = parsePagination(query);
  // Exclude legacy template seed rows that never had an owner account.
  const filter = {
    status: "available",
    ownerId: { $exists: true, $ne: null },
  };
  const requestedListingType = query.listingType ?? query.type;

  if (requestedListingType !== undefined) {
    const listingType = requestedListingType === "buy"
      ? "sale"
      : requestedListingType;
    assertAllowed(listingType, LISTING_TYPES, "listing type");
    filter.listingType = listingType;
  }

  if (query.propertyType !== undefined) {
    assertAllowed(query.propertyType, PROPERTY_TYPES, "property type");
    filter.propertyType = query.propertyType;
  }

  if (query.furnishing !== undefined) {
    assertAllowed(query.furnishing, FURNISHING_TYPES, "furnishing");
    filter.furnishing = query.furnishing;
  }

  if (query.bedrooms !== undefined) {
    filter.bedrooms = parseNonNegativeInteger(query.bedrooms, "bedrooms");
  }

  const location = getOptionalText(query.city ?? query.location, "city", 100);
  if (location) {
    // Escape user text so location searches cannot inject regular-expression operators.
    const expression = new RegExp(escapeRegex(location), "i");
    filter.$or = [{ city: expression }, { locality: expression }];
  }

  const locality = getOptionalText(query.locality, "locality", 100);
  if (locality) {
    filter.locality = new RegExp(escapeRegex(locality), "i");
  }

  const priceRange = parsePriceRange(query);
  if (priceRange) {
    filter.price = priceRange;
  }

  const sortBy = query.sort ?? "recommended";
  const sortOptions = {
    recommended: { listedDate: -1, _id: -1 },
    newest: { listedDate: -1, _id: -1 },
    "price-asc": { price: 1, _id: 1 },
    "price-desc": { price: -1, _id: -1 },
  };
  if (!Object.hasOwn(sortOptions, sortBy)) {
    throw createError(400, "Choose a valid property sort order.");
  }

  return {
    filter,
    sort: sortOptions[sortBy],
    page,
    limit,
    skip,
  };
}

function parsePriceRange(query) {
  const hasBudget = query.budget !== undefined && query.budget !== "";
  const hasMinPrice = query.minPrice !== undefined && query.minPrice !== "";
  const hasMaxPrice = query.maxPrice !== undefined && query.maxPrice !== "";

  if (hasBudget && (hasMinPrice || hasMaxPrice)) {
    throw createError(400, "Use either budget or minPrice/maxPrice, not both.");
  }

  if (hasBudget) {
    if (typeof query.budget !== "string") {
      throw createError(400, "Budget must be a valid price range.");
    }

    const openEnded = /^(\d+(?:\.\d+)?)\+$/.exec(query.budget);
    if (openEnded) {
      const minimum = Number(openEnded[1]);
      if (!Number.isFinite(minimum)) {
        throw createError(400, "Budget must be a valid price range.");
      }
      return { $gte: minimum };
    }

    const bounded = /^(\d+(?:\.\d+)?)-(\d+(?:\.\d+)?)$/.exec(query.budget);
    if (!bounded) {
      throw createError(400, "Budget must be a valid price range.");
    }

    const minimum = Number(bounded[1]);
    const maximum = Number(bounded[2]);
    if (!Number.isFinite(minimum) || !Number.isFinite(maximum) || maximum <= minimum) {
      throw createError(400, "Budget maximum must be greater than its minimum.");
    }
    return { $gte: minimum, $lt: maximum };
  }

  if (!hasMinPrice && !hasMaxPrice) return undefined;

  const range = {};
  if (hasMinPrice) range.$gte = parseNonNegativeNumber(query.minPrice, "minPrice");
  if (hasMaxPrice) range.$lte = parseNonNegativeNumber(query.maxPrice, "maxPrice");
  if (range.$gte !== undefined && range.$lte !== undefined && range.$gte > range.$lte) {
    throw createError(400, "maxPrice must be greater than or equal to minPrice.");
  }
  return range;
}

function assertAllowed(value, allowedValues, label) {
  if (typeof value !== "string" || !allowedValues.includes(value)) {
    throw createError(400, `Choose a valid ${label}.`);
  }
}

function getOptionalText(value, label, maximumLength) {
  if (value === undefined || value === "") return "";
  if (typeof value !== "string") {
    throw createError(400, `${label} must be text.`);
  }

  const normalized = value.trim();
  if (normalized.length > maximumLength) {
    throw createError(400, `${label} cannot exceed ${maximumLength} characters.`);
  }
  return normalized;
}

function parsePositiveInteger(value, label, defaultValue) {
  if (value === undefined || value === "") return defaultValue;
  if (typeof value !== "string" || !/^[1-9]\d*$/.test(value)) {
    throw createError(400, `${label} must be a positive integer.`);
  }
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed)) {
    throw createError(400, `${label} is outside the supported range.`);
  }
  return parsed;
}

function parseNonNegativeInteger(value, label) {
  if (typeof value !== "string" || !/^(0|[1-9]\d*)$/.test(value)) {
    throw createError(400, `${label} must be a non-negative integer.`);
  }
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed)) {
    throw createError(400, `${label} is outside the supported range.`);
  }
  return parsed;
}

function parseNonNegativeNumber(value, label) {
  if (typeof value !== "string" || value.trim() === "") {
    throw createError(400, `${label} must be a non-negative number.`);
  }
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed < 0) {
    throw createError(400, `${label} must be a non-negative number.`);
  }
  return parsed;
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function createError(statusCode, message) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}
