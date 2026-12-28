const express = require("express");
const cors = require("cors");
require("dotenv").config();

const { Pool } = require("pg");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const { createClient } = require("redis");
const crypto = require("crypto");
const cookieParser = require("cookie-parser");
const app = express();
const PORT = Number(process.env.PORT) || 5001;
const secureCookies = process.env.NODE_ENV === "production";

const pool = new Pool(
  process.env.DATABASE_URL
    ? {
        connectionString: process.env.DATABASE_URL,
      }
    : {
        user: process.env.DB_USER,
        host: process.env.DB_HOST,
        database: process.env.DB_NAME,
        password: process.env.DB_PASSWORD,
        port: process.env.DB_PORT,
      },
);
const redisClient = createClient({
  url: process.env.REDIS_URL,
});

redisClient.on("error", (error) => {
  console.log("Redis Client Error: ", error);
});

app.use(
  cors({
    origin: process.env.FRONTEND_URL || "http://localhost:5173",
    credentials: true,
  }),
);

app.use(express.json());
app.use(cookieParser());

async function authenticateToken(req, res, next) {
  const authHeader = req.headers["authorization"];
  const token = authHeader && authHeader.split(" ")[1];

  if (!token) {
    return res.status(401).json({
      error: "Access token required",
    });
  }

  let tokenUser;

  try {
    tokenUser = jwt.verify(token, process.env.JWT_SECRET);
  } catch (error) {
    return res.status(403).json({
      error: "Invalid or expired access token",
    });
  }

  try {
    const result = await pool.query(
      `SELECT id, role, apartment_id, approval_status
       FROM users
       WHERE id = $1`,
      [tokenUser.userId],
    );

    if (
      result.rows.length === 0 ||
      result.rows[0].approval_status !== "approved"
    ) {
      return res.status(403).json({
        error: "Account is not approved or no longer exists",
      });
    }

    const currentUser = result.rows[0];

    // Use current database values rather than potentially stale JWT values.
    req.user = {
      ...tokenUser,
      userId: currentUser.id,
      role: currentUser.role,
      apartmentId: currentUser.apartment_id,
    };

    next();
  } catch (error) {
    console.error("Error authenticating user:", error);
    return res.status(500).json({
      error: "Failed to authenticate user",
    });
  }
}

function authorizeRoles(...allowedRoles) {
  return (req, res, next) => {
    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        error: "Access denied",
      });
    }

    next();
  };
}

function authorizeApartment(req, res, next) {
  const requestedApartmentId = Number(req.params.id);

  if (req.user.role === "admin") {
    return next();
  }

  if (
    req.user.role === "resident" &&
    Number(req.user.apartmentId) === requestedApartmentId
  ) {
    return next();
  }
  return res.status(403).json({ error: "Access denied" });
}

app.get("/", (req, res) => {
  res.json({
    message: "Apartment subscription API is running!",
  });
});

app.get(
  "/api/redis-test",
  authenticateToken,
  authorizeRoles("admin"),
  async (req, res) => {
    try {
      await redisClient.set("test_key", "Hello from Redis!");
      const value = await redisClient.get("test_key");
      res.json({
        message: "Redis is working!",
        value: value,
      });
    } catch (error) {
      console.log("Redis test error:", error);
      res.status(500).json({
        error: "Redis test failed",
      });
    }
  },
);

// Public apartment list used by the resident registration form.
app.get("/api/public/apartments", async (req, res) => {
  try {
    const result = await pool.query(
      "SELECT id, unit_number, floor FROM apartments ORDER BY floor, unit_number"
    );
    res.json(result.rows);
  } catch (error) {
    console.error("Error fetching public apartments:", error);
    res.status(500).json({
      error: "Failed to fetch apartments",
    });
  }
});

app.get(
  "/api/apartments",
  authenticateToken,
  authorizeRoles("admin"),
  async (req, res) => {
    try {
      const result = await pool.query("SELECT * FROM APARTMENTS");
      res.json(result.rows);
    } catch (error) {
      console.log("Error fetching apartments:", error);
      res.status(500).json({
        error: "Failed to fetch apartments",
      });
    }
  },
);

app.post("/api/auth/login", async (req, res) => {
  try {
    const { email, password } = req.body;

    const result = await pool.query(
      `SELECT *
       FROM users
       WHERE LOWER(TRIM(email)) = $1`,
      [String(email || "").trim().toLowerCase()],
    );

    if (result.rows.length === 0) {
      return res.status(401).json({
        error: "Invalid email or password",
      });
    }

    const user = result.rows[0];

    const passwordMatch = await bcrypt.compare(password, user.password_hash);

    if (!passwordMatch) {
      return res.status(401).json({
        error: "Invalid email or password",
      });
    }

    // Only administrator-approved accounts may log in.
    if (user.approval_status === "pending") {
      return res.status(403).json({
        error: "Your registration is awaiting admin approval.",
      });
    }

    if (user.approval_status === "rejected") {
      return res.status(403).json({
        error: "Your registration was rejected. Please contact the administrator.",
      });
    }

    const accessToken = jwt.sign(
      {
        userId: user.id,
        role: user.role,
        apartmentId: user.apartment_id,
      },
      process.env.JWT_SECRET,
      { expiresIn: "15m" },
    );

    const refreshToken = crypto.randomBytes(64).toString("hex");

    const refreshTokenHash = crypto
      .createHash("sha256")
      .update(refreshToken)
      .digest("hex");

    await redisClient.set(`refresh:${refreshTokenHash}`, String(user.id), {
      EX: 7 * 24 * 60 * 60,
    });

    res.cookie("refreshToken", refreshToken, {
      httpOnly: true,
      secure: secureCookies,
      sameSite: "lax",
      path: "/api/auth",
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });

    res.json({
      message: "Login successful",
      accessToken,
      user: {
        id: user.id,
        email: user.email,
        role: user.role,
        apartment_id: user.apartment_id,
      },
    });
  } catch (error) {
    console.log("Error logging in:", error);
    res.status(500).json({
      error: "Failed to login",
    });
  }
});

app.post("/api/auth/refresh", async (req, res) => {
  try {
    const refreshToken = req.cookies.refreshToken;

    if (!refreshToken) {
      return res.status(401).json({
        error: "Refresh token required",
      });
    }

    const refreshTokenHash = crypto
      .createHash("sha256")
      .update(refreshToken)
      .digest("hex");

    const userId = await redisClient.get(`refresh:${refreshTokenHash}`);

    if (!userId) {
      return res.status(403).json({
        error: "Invalid or expired refresh token",
      });
    }

    const result = await pool.query(
      `SELECT id, email, role, apartment_id, approval_status
       FROM users
       WHERE id = $1`,
      [userId],
    );

    if (
      result.rows.length === 0 ||
      result.rows[0].approval_status !== "approved"
    ) {
      // Invalidate the refresh token for missing or unapproved accounts.
      await redisClient.del(`refresh:${refreshTokenHash}`);

      res.clearCookie("refreshToken", {
        httpOnly: true,
        secure: secureCookies,
        sameSite: "lax",
        path: "/api/auth",
      });

      return res.status(403).json({
        error: "Account is not approved or no longer exists",
      });
    }

    const user = result.rows[0];

    const accessToken = jwt.sign(
      {
        userId: user.id,
        role: user.role,
        apartmentId: user.apartment_id,
      },
      process.env.JWT_SECRET,
      { expiresIn: "15m" },
    );

    res.json({
      message: "Access token refreshed",
      accessToken,
    });
  } catch (error) {
    console.log("Error refreshing token:", error);
    res.status(500).json({
      error: "Failed to refresh token",
    });
  }
});

app.post("/api/auth/logout", async (req, res) => {
  try {
    const refreshToken = req.cookies.refreshToken;

    if (refreshToken) {
      const refreshTokenHash = crypto
        .createHash("sha256")
        .update(refreshToken)
        .digest("hex");

      await redisClient.del(`refresh:${refreshTokenHash}`);
    }

    res.clearCookie("refreshToken", {
      httpOnly: true,
      secure: secureCookies,
      sameSite: "lax",
      path: "/api/auth",
    });

    res.json({
      message: "Logout successful",
    });
  } catch (error) {
    console.log("Error logging out:", error);
    res.status(500).json({
      error: "Failed to logout",
    });
  }
});

// Return the currently authenticated user's information.
app.get("/api/auth/me", authenticateToken, async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT id, email, role, apartment_id
       FROM users
       WHERE id = $1`,
      [req.user.userId],
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        error: "User not found",
      });
    }

    res.json({
      user: result.rows[0],
    });
  } catch (error) {
    console.log("Error fetching current user:", error);

    res.status(500).json({
      error: "Failed to fetch current user",
    });
  }
});

app.get(
  "/api/apartments/:id/subscriptions",
  authenticateToken,
  authorizeApartment,
  async (req, res) => {
    try {
      const apartmentId = req.params.id;
      const result = await pool.query(
        `SELECT 
      subscriptions.id,
      subscriptions.publication_id,
      apartments.unit_number,
      publications.name,
      publications.type,
      publications.price_monthly
      FROM subscriptions
      JOIN apartments
        ON subscriptions.apartment_id = apartments.id
      JOIN publications
        ON subscriptions.publication_id = publications.id
      WHERE apartments.id = $1
      AND subscriptions.active = TRUE;`,
        [apartmentId],
      );
      res.json(result.rows);
    } catch (error) {
      console.log("Error fetching subscriptions", error);
      res.status(500).json({
        error: "Failed to fetch subscriptions",
      });
    }
  },
);

app.get(
  "/api/apartments/:id/bill",
  authenticateToken,
  authorizeApartment,
  async (req, res) => {
    try {
      const apartmentId = req.params.id;
      const result = await pool.query(
        `
    SELECT
      apartments.unit_number,
      SUM(publications.price_monthly) AS total_monthly_bill
    FROM subscriptions
    JOIN apartments
      ON subscriptions.apartment_id = apartments.id
    JOIN publications
      ON subscriptions.publication_id = publications.id
    WHERE apartments.id = $1
    AND subscriptions.active = TRUE
    GROUP BY apartments.unit_number;`,
        [apartmentId],
      );

      res.json(result.rows);
    } catch (error) {
      console.error("Error fetching bill", error);
      res.status(500).json({
        error: "Failed to fetch bill",
      });
    }
  },
);

app.patch(
  "/api/subscriptions/:id/cancel",
  authenticateToken,
  authorizeRoles("admin", "resident"),
  async (req, res) => {
    try {
      const subscriptionId = Number(req.params.id);
      const subscriptionResult = await pool.query(
        `SELECT apartment_id, active
         FROM subscriptions
         WHERE id = $1 
        `,
        [subscriptionId],
      );

      if (subscriptionResult.rows.length === 0) {
        return res.status(404).json({
          error: "Subscription not found",
        });
      }

      if (!subscriptionResult.rows[0].active) {
        return res.status(400).json({
          error: "Subscription already cancelled",
        });
      }

      const subscriptionApartmentId = subscriptionResult.rows[0].apartment_id;

      if (
        req.user.role === "resident" &&
        Number(req.user.apartmentId) !== Number(subscriptionApartmentId)
      ) {
        return res.status(403).json({
          error: "You can only cancel subscriptions for your own apartment",
        });
      }
      const result = await pool.query(
        `
      UPDATE subscriptions
      SET 
        active = FALSE,
        end_date = CURRENT_DATE
      WHERE id = $1 AND active = TRUE
      RETURNING *`,
        [subscriptionId],
      );

      res.json({
        message: "Subscription cancelled successfully",
        subscription: result.rows[0],
      });
    } catch (error) {
      console.error("Error cancelling subscription:", error);
      res.status(500).json({
        error: "Failed to cancel subscription",
      });
    }
  },
);

app.post(
  "/api/subscriptions",
  authenticateToken,
  authorizeRoles("admin", "resident"),
  async (req, res) => {
    const { apartment_id, publication_id, start_date } = req.body || {};
    const apartmentId = Number(apartment_id);
    const publicationId = Number(publication_id);

    if (
      !Number.isInteger(apartmentId) ||
      apartmentId <= 0 ||
      !Number.isInteger(publicationId) ||
      publicationId <= 0
    ) {
      return res.status(400).json({
        error: "Valid apartment, publication and start date are required",
      });
    }

    const startDateMatch =
      typeof start_date === "string"
        ? /^(\d{4})-(\d{2})-(\d{2})$/.exec(start_date)
        : null;
    const startDateYear = startDateMatch ? Number(startDateMatch[1]) : 0;
    const startDateMonth = startDateMatch ? Number(startDateMatch[2]) : 0;
    const startDateDay = startDateMatch ? Number(startDateMatch[3]) : 0;
    const daysInStartDateMonth = [
      31,
      startDateYear % 4 === 0 &&
      (startDateYear % 100 !== 0 || startDateYear % 400 === 0)
        ? 29
        : 28,
      31,
      30,
      31,
      30,
      31,
      31,
      30,
      31,
      30,
      31,
    ][startDateMonth - 1];

    if (
      !startDateMatch ||
      startDateYear === 0 ||
      !daysInStartDateMonth ||
      startDateDay < 1 ||
      startDateDay > daysInStartDateMonth
    ) {
      return res.status(400).json({
        error: "A valid start date in YYYY-MM-DD format is required.",
      });
    }

    if (
      req.user.role === "resident" &&
      Number(req.user.apartmentId) !== apartmentId
    ) {
      return res.status(403).json({
        error: "You can only create subscriptions for your own apartment",
      });
    }

    let client;
    let transactionStarted = false;
    try {
      client = await pool.connect();
      await client.query("BEGIN");
      transactionStarted = true;

      // Serialize inserts for this apartment/publication pair without schema changes.
      await client.query(
        "SELECT pg_advisory_xact_lock($1::integer, $2::integer)",
        [apartmentId, publicationId],
      );

      const publicationResult = await client.query(
        "SELECT id, is_active FROM publications WHERE id = $1",
        [publicationId],
      );

      if (publicationResult.rows.length === 0) {
        await client.query("ROLLBACK");
        transactionStarted = false;
        return res.status(404).json({
          error: "Publication not found.",
        });
      }

      if (!publicationResult.rows[0].is_active) {
        await client.query("ROLLBACK");
        transactionStarted = false;
        return res.status(400).json({
          error: "This publication is archived and cannot be subscribed to.",
        });
      }

      const existingSubscription = await client.query(
        `SELECT id
         FROM subscriptions
         WHERE apartment_id = $1
           AND publication_id = $2
           AND active = TRUE
         LIMIT 1`,
        [apartmentId, publicationId],
      );
      if (existingSubscription.rows.length > 0) {
        await client.query("ROLLBACK");
        transactionStarted = false;
        return res.status(409).json({
          error: "This apartment already has an active subscription to this publication.",
        });
      }

      const result = await client.query(
        `INSERT INTO subscriptions (
           apartment_id,
           publication_id,
           start_date,
           active
         )
         VALUES ($1, $2, $3, TRUE)
         RETURNING *`,
        [apartmentId, publicationId, start_date],
      );

      await client.query("COMMIT");
      transactionStarted = false;
      return res.status(201).json({
        message: "Subscription created successfully",
        subscription: result.rows[0],
      });
    } catch (error) {
      if (client && transactionStarted) {
        try {
          await client.query("ROLLBACK");
        } catch (rollbackError) {
          console.error("Error rolling back subscription creation:", rollbackError);
        }
      }
      console.error("Error creating subscription", error);
      return res.status(500).json({
        error: "Failed to create subscription",
      });
    } finally {
      client?.release();
    }
  },
);

app.get("/api/publications", authenticateToken, async (req, res) => {
  try {
    let query = "SELECT * FROM publications";
    const params = [];

    if (req.user.role === "resident") {
      query += " WHERE is_active = TRUE";
    } else if (req.user.role === "vendor") {
      query += " WHERE vendor_id = $1";
      params.push(req.user.userId);
    }

    query += " ORDER BY id";
    const result = await pool.query(query, params);
    res.json(result.rows);
  } catch (error) {
    console.log("Error fetching publications", error);
    res.status(500).json({
      error: "Failed to fetch publications",
    });
  }
});

app.post(
  "/api/publications",
  authenticateToken,
  authorizeRoles("admin"),
  async (req, res) => {
    try {
      const { name, type, description = "", language = "English", price_monthly, is_active = true } = req.body;
      const price = Number(price_monthly);
      if (!name?.trim() || !["newspaper", "magazine"].includes(String(type).toLowerCase()) || !Number.isFinite(price) || price < 0) {
        return res.status(400).json({ error: "Valid name, type and monthly price are required." });
      }
      const result = await pool.query(
        `
      INSERT INTO publications (
      name,
      type,
      price_monthly,
      description,
      language,
      is_active,
      vendor_id
      )
      VALUES ($1, $2, $3, $4, $5, $6, NULL)
      RETURNING *;`,
        [name.trim(), String(type).toLowerCase(), price, String(description).trim(), String(language).trim() || "English", Boolean(is_active)],
      );

      res.status(201).json({
        message: "Publication added successfully",
        publication: result.rows[0],
      });
    } catch (error) {
      console.log("Error adding publication", error);
      res.status(500).json({
        error: "Failed to add publication",
      });
    }
  },
);

app.patch(
  "/api/publications/:id",
  authenticateToken,
  authorizeRoles("admin"),
  async (req, res) => {
    try {
      const publicationId = req.params.id;
      const { name, type, description, language, price_monthly, is_active } = req.body;
      const price = Number(price_monthly);
      if (!name?.trim() || !["newspaper", "magazine"].includes(String(type).toLowerCase()) || !Number.isFinite(price) || price < 0) {
        return res.status(400).json({ error: "Valid name, type and monthly price are required." });
      }

      const result = await pool.query(
        `UPDATE publications
        SET
          name = $1,
          type = $2,
          price_monthly = $3,
          description = COALESCE($4, description),
          language = COALESCE($5, language),
          is_active = COALESCE($6, is_active)
        WHERE id = $7
        RETURNING *;
        `,
        [
          name.trim(),
          String(type).toLowerCase(),
          price,
          typeof description === "string" ? description.trim() : null,
          typeof language === "string" && language.trim() ? language.trim() : null,
          typeof is_active === "boolean" ? is_active : null,
          publicationId,
        ],
      );

      if (result.rows.length === 0) {
        return res.status(404).json({
          error: "Publication not found",
        });
      }

      res.json({
        message: "Publication updated successfully",
        publication: result.rows[0],
      });
    } catch (error) {
      console.log("Error updating publication", error);
      res.status(500).json({
        error: "Failed to update publication",
      });
    }
  },
);

app.post(
  "/api/apartments",
  authenticateToken,
  authorizeRoles("admin"),
  async (req, res) => {
    try {
      const { unit_number, floor } = req.body;

      const result = await pool.query(
        `
      INSERT INTO apartments (
      unit_number,
      floor)
      VALUES ($1, $2)
      RETURNING *;
      `,
        [unit_number, floor],
      );
      res.status(201).json({
        message: "Apartment added successfully",
        apartment: result.rows[0],
      });
    } catch (error) {
      console.log("Error creating apartment", error);
      res.status(500).json({
        error: "Failed to create apartment",
      });
    }
  },
);

app.patch(
  "/api/apartments/:id",
  authenticateToken,
  authorizeRoles("admin"),
  async (req, res) => {
    try {
      const apartmentId = req.params.id;
      const { unit_number, floor } = req.body;

      const result = await pool.query(
        `
      UPDATE apartments
      SET 
        unit_number = $1,
        floor = $2 
      WHERE id = $3
      RETURNING *;
      `,
        [unit_number, floor, apartmentId],
      );
      if (result.rows.length === 0) {
        return res.status(404).json({
          error: "Apartment not found",
        });
      }

      res.json({
        message: "Apartment updated successfully",
        apartment: result.rows[0],
      });
    } catch (error) {
      console.log("Error updating apartment", error);
      res.status(500).json({
        error: "Failed to update apartment",
      });
    }
  },
);

// Public resident registration endpoint.
// New accounts must be approved by an administrator before login.
app.post("/api/auth/register", async (req, res) => {
  try {
    const { email, password, apartment_id, role = "resident" } = req.body;
    const requestedRole = String(role).trim().toLowerCase();

    const normalizedEmail =
      typeof email === "string" ? email.trim().toLowerCase() : "";
    const apartmentId = Number(apartment_id);

    if (!normalizedEmail || !password) {
      return res.status(400).json({
        error: "Email and password are required.",
      });
    }

    if (!["resident", "vendor"].includes(requestedRole)) {
      return res.status(400).json({
        error: "Only resident and vendor registrations are allowed.",
      });
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      return res.status(400).json({
        error: "Please provide a valid email address.",
      });
    }

    if (typeof password !== "string" || password.length < 8) {
      return res.status(400).json({
        error: "Password must be at least 8 characters long.",
      });
    }

    if (requestedRole === "resident") {
      if (!Number.isInteger(apartmentId) || apartmentId <= 0) {
        return res.status(400).json({
          error: "Please select a valid apartment.",
        });
      }

      const apartmentResult = await pool.query(
        "SELECT id FROM apartments WHERE id = $1",
        [apartmentId],
      );

      if (apartmentResult.rows.length === 0) {
        return res.status(400).json({
          error: "The selected apartment does not exist.",
        });
      }
    }

    const passwordHash = await bcrypt.hash(password, 10);

    const result = await pool.query(
      `INSERT INTO users (
        email,
        password_hash,
        role,
        apartment_id,
        approval_status
      )
      VALUES ($1, $2, $3, $4, 'pending')
      RETURNING id, email, role, apartment_id, approval_status`,
      [
        normalizedEmail,
        passwordHash,
        requestedRole,
        requestedRole === "resident" ? apartmentId : null,
      ],
    );

    return res.status(201).json({
      message: "Registration submitted. Your account is awaiting admin approval.",
      user: result.rows[0],
    });
  } catch (error) {
    if (error.code === "23505") {
      return res.status(409).json({
        error: "An account with this email already exists.",
      });
    }

    console.error("Error registering user:", error);
    return res.status(500).json({
      error: "Failed to register user.",
    });
  }
});

// Admin: view resident registrations awaiting approval.
app.get(
  "/api/admin/registrations/pending",
  authenticateToken,
  authorizeRoles("admin"),
  async (req, res) => {
    try {
      const result = await pool.query(
        `SELECT
           users.id,
           users.email,
           users.role,
           users.apartment_id,
           apartments.unit_number,
           apartments.floor
         FROM users
         LEFT JOIN apartments ON apartments.id = users.apartment_id
         WHERE users.role IN ('resident', 'vendor')
           AND users.approval_status = 'pending'
         ORDER BY users.id`,
      );

      res.json(result.rows);
    } catch (error) {
      console.error("Error fetching pending registrations:", error);
      res.status(500).json({
        error: "Failed to fetch pending registrations",
      });
    }
  },
);

// Admin: approve a pending resident registration.
app.patch(
  "/api/admin/registrations/:id/approve",
  authenticateToken,
  authorizeRoles("admin"),
  async (req, res) => {
    try {
      const userId = Number(req.params.id);

      if (!Number.isInteger(userId) || userId <= 0) {
        return res.status(400).json({ error: "Invalid user ID" });
      }

      const result = await pool.query(
        `UPDATE users
         SET approval_status = 'approved'
         WHERE id = $1
           AND role IN ('resident', 'vendor')
           AND approval_status = 'pending'
         RETURNING id, email, role, apartment_id, approval_status`,
        [userId],
      );

      if (result.rows.length === 0) {
        return res.status(404).json({
          error: "Pending resident registration not found",
        });
      }

      res.json({
        message: "Resident registration approved",
        user: result.rows[0],
      });
    } catch (error) {
      console.error("Error approving registration:", error);
      res.status(500).json({
        error: "Failed to approve registration",
      });
    }
  },
);

// Admin: reject a pending resident registration.
app.patch(
  "/api/admin/registrations/:id/reject",
  authenticateToken,
  authorizeRoles("admin"),
  async (req, res) => {
    try {
      const userId = Number(req.params.id);

      if (!Number.isInteger(userId) || userId <= 0) {
        return res.status(400).json({ error: "Invalid user ID" });
      }

      const result = await pool.query(
        `UPDATE users
         SET approval_status = 'rejected'
         WHERE id = $1
           AND role IN ('resident', 'vendor')
           AND approval_status = 'pending'
         RETURNING id, email, role, apartment_id, approval_status`,
        [userId],
      );

      if (result.rows.length === 0) {
        return res.status(404).json({
          error: "Pending resident registration not found",
        });
      }

      res.json({
        message: "Resident registration rejected",
        user: result.rows[0],
      });
    } catch (error) {
      console.error("Error rejecting registration:", error);
      res.status(500).json({
        error: "Failed to reject registration",
      });
    }
  },
);

// Admin: view all vendor accounts.
app.get(
  "/api/admin/vendors",
  authenticateToken,
  authorizeRoles("admin"),
  async (req, res) => {
    try {
      const result = await pool.query(
        `SELECT id, email, role, approval_status
         FROM users
         WHERE role = 'vendor'
         ORDER BY id`,
      );
      res.json(result.rows);
    } catch (error) {
      console.error("Error fetching vendors:", error);
      res.status(500).json({ error: "Failed to fetch vendors" });
    }
  },
);

function validateVendorPublication(req, res) {
  const body = req.body;
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    res.status(400).json({ error: "A publication object is required." });
    return null;
  }

  const {
    name,
    type,
    description = "",
    language = "English",
    price_monthly,
    is_active,
  } = body;

  if (typeof name !== "string" || !name.trim()) {
    res.status(400).json({ error: "Publication name is required." });
    return null;
  }
  const normalizedName = name.trim();
  if ([...normalizedName].length > 255) {
    res.status(400).json({ error: "Publication name must be 255 characters or fewer." });
    return null;
  }

  if (typeof type !== "string") {
    res.status(400).json({ error: "Publication type must be newspaper or magazine." });
    return null;
  }
  const normalizedType = type.trim().toLowerCase();
  if (!["newspaper", "magazine"].includes(normalizedType)) {
    res.status(400).json({ error: "Publication type must be newspaper or magazine." });
    return null;
  }

  if (typeof description !== "string") {
    res.status(400).json({ error: "Publication description must be text." });
    return null;
  }
  if (typeof language !== "string") {
    res.status(400).json({ error: "Publication language must be text." });
    return null;
  }
  const normalizedLanguage = language.trim() || "English";
  if ([...normalizedLanguage].length > 100) {
    res.status(400).json({ error: "Publication language must be 100 characters or fewer." });
    return null;
  }

  if (
    is_active !== undefined &&
    typeof is_active !== "boolean"
  ) {
    res.status(400).json({ error: "Publication availability must be a boolean." });
    return null;
  }

  if (
    !(
      typeof price_monthly === "number" ||
      (typeof price_monthly === "string" && price_monthly.trim() !== "")
    )
  ) {
    res.status(400).json({ error: "Monthly price must be zero or a positive number." });
    return null;
  }
  const price = Number(price_monthly);
  if (!Number.isFinite(price) || price < 0) {
    res.status(400).json({ error: "Monthly price must be zero or a positive number." });
    return null;
  }

  return {
    name: normalizedName,
    type: normalizedType,
    description: description.trim(),
    language: normalizedLanguage,
    price,
    is_active: typeof is_active === "boolean" ? is_active : true,
  };
}

app.get(
  "/api/vendor/dashboard",
  authenticateToken,
  authorizeRoles("vendor"),
  async (req, res) => {
    try {
      const vendorId = req.user.userId;
      const [summary, publications, popular] = await Promise.all([
        pool.query(
          `SELECT
             COUNT(*)::int AS total_publications,
             COUNT(*) FILTER (WHERE LOWER(type) = 'newspaper')::int AS newspapers,
             COUNT(*) FILTER (WHERE LOWER(type) = 'magazine')::int AS magazines
           FROM publications
           WHERE vendor_id = $1`,
          [vendorId],
        ),
        pool.query(
          `SELECT
             p.id,
             p.name,
             p.type,
             p.description,
             p.language,
             p.price_monthly,
             p.is_active,
             COUNT(DISTINCT s.apartment_id)::int AS active_subscription_count
           FROM publications p
           LEFT JOIN subscriptions s ON s.publication_id = p.id AND s.active = TRUE
           WHERE p.vendor_id = $1
           GROUP BY p.id
           ORDER BY p.name`,
          [vendorId],
        ),
        pool.query(
          `SELECT
             p.id,
             p.name,
             p.type,
             COUNT(DISTINCT s.apartment_id)::int AS active_subscription_count
           FROM publications p
           LEFT JOIN subscriptions s ON s.publication_id = p.id AND s.active = TRUE
           WHERE p.vendor_id = $1
           GROUP BY p.id
           ORDER BY active_subscription_count DESC, p.name
           LIMIT 5`,
          [vendorId],
        ),
      ]);

      const totalResult = await pool.query(
        `SELECT COUNT(DISTINCT s.apartment_id)::int AS total_active_apartment_subscriptions
         FROM subscriptions s
         JOIN publications p ON p.id = s.publication_id
         WHERE p.vendor_id = $1 AND s.active = TRUE`,
        [vendorId],
      );

      res.json({
        ...summary.rows[0],
        total_active_apartment_subscriptions:
          totalResult.rows[0].total_active_apartment_subscriptions,
        publications: publications.rows,
        most_popular: popular.rows,
      });
    } catch (error) {
      console.error("Error fetching vendor dashboard:", error);
      res.status(500).json({ error: "Failed to fetch vendor dashboard" });
    }
  },
);

app.get(
  "/api/vendor/publications",
  authenticateToken,
  authorizeRoles("vendor"),
  async (req, res) => {
    try {
      const result = await pool.query(
        `SELECT
           p.id,
           p.name,
           p.type,
           p.description,
           p.language,
           p.price_monthly,
           p.is_active,
           COUNT(DISTINCT s.apartment_id)::int AS active_subscription_count
         FROM publications p
         LEFT JOIN subscriptions s ON s.publication_id = p.id AND s.active = TRUE
         WHERE p.vendor_id = $1
         GROUP BY p.id
         ORDER BY p.name`,
        [req.user.userId],
      );
      res.json(result.rows);
    } catch (error) {
      console.error("Error fetching vendor publications:", error);
      res.status(500).json({ error: "Failed to fetch vendor publications" });
    }
  },
);

app.post(
  "/api/vendor/publications",
  authenticateToken,
  authorizeRoles("vendor"),
  async (req, res) => {
    const publication = validateVendorPublication(req, res);
    if (!publication) return;

    try {
      const result = await pool.query(
        `INSERT INTO publications
         (name, type, description, language, price_monthly, is_active, vendor_id)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         RETURNING *`,
        [
          publication.name,
          publication.type,
          publication.description,
          publication.language,
          publication.price,
          publication.is_active,
          req.user.userId,
        ],
      );
      res.status(201).json({
        message: "Publication added successfully",
        publication: result.rows[0],
      });
    } catch (error) {
      console.error("Error creating vendor publication:", error);
      res.status(500).json({ error: "Failed to add publication" });
    }
  },
);

app.put(
  "/api/vendor/publications/:id",
  authenticateToken,
  authorizeRoles("vendor"),
  async (req, res) => {
    const publicationId = Number(req.params.id);
    if (!Number.isInteger(publicationId) || publicationId <= 0) {
      return res.status(400).json({ error: "Invalid publication ID" });
    }
    const publication = validateVendorPublication(req, res);
    if (!publication) return;

    try {
      const result = await pool.query(
        `UPDATE publications
         SET name = $1, type = $2, description = $3, language = $4,
             price_monthly = $5, is_active = $6
         WHERE id = $7 AND vendor_id = $8
         RETURNING *`,
        [
          publication.name,
          publication.type,
          publication.description,
          publication.language,
          publication.price,
          publication.is_active,
          publicationId,
          req.user.userId,
        ],
      );
      if (result.rows.length === 0) {
        return res.status(404).json({
          error: "Publication not found or it does not belong to you",
        });
      }
      res.json({
        message: "Publication updated successfully",
        publication: result.rows[0],
      });
    } catch (error) {
      console.error("Error updating vendor publication:", error);
      res.status(500).json({ error: "Failed to update publication" });
    }
  },
);

app.patch(
  "/api/vendor/publications/:id/archive",
  authenticateToken,
  authorizeRoles("vendor"),
  async (req, res) => {
    const publicationId = Number(req.params.id);
    if (!Number.isInteger(publicationId) || publicationId <= 0) {
      return res.status(400).json({ error: "Invalid publication ID" });
    }
    try {
      const result = await pool.query(
        `UPDATE publications
         SET is_active = FALSE
         WHERE id = $1 AND vendor_id = $2
         RETURNING *`,
        [publicationId, req.user.userId],
      );
      if (result.rows.length === 0) {
        return res.status(404).json({
          error: "Publication not found or it does not belong to you",
        });
      }
      res.json({
        message: "Publication archived successfully",
        publication: result.rows[0],
      });
    } catch (error) {
      console.error("Error archiving vendor publication:", error);
      res.status(500).json({ error: "Failed to archive publication" });
    }
  },
);

app.get(
  "/api/vendor/analytics",
  authenticateToken,
  authorizeRoles("vendor"),
  async (req, res) => {
    try {
      const vendorId = req.user.userId;
      const [analytics, totals, popular] = await Promise.all([
        pool.query(
          `SELECT
             p.id,
             p.name,
             p.type,
             p.price_monthly,
             p.is_active,
             COUNT(DISTINCT s.apartment_id) FILTER (WHERE s.active = TRUE)::int AS active_subscription_count
           FROM publications p
           LEFT JOIN subscriptions s ON s.publication_id = p.id
           WHERE p.vendor_id = $1
           GROUP BY p.id
           ORDER BY active_subscription_count DESC, p.name`,
          [vendorId],
        ),
        pool.query(
          `SELECT
             COUNT(DISTINCT s.apartment_id) FILTER (WHERE s.active = TRUE)::int AS total_active_apartment_subscriptions,
             COUNT(DISTINCT p.id) FILTER (WHERE LOWER(p.type) = 'newspaper')::int AS newspapers,
             COUNT(DISTINCT p.id) FILTER (WHERE LOWER(p.type) = 'magazine')::int AS magazines
           FROM publications p
           LEFT JOIN subscriptions s ON s.publication_id = p.id
           WHERE p.vendor_id = $1`,
          [vendorId],
        ),
        pool.query(
          `SELECT p.id, p.name, p.type,
                  COUNT(DISTINCT s.apartment_id) FILTER (WHERE s.active = TRUE)::int AS active_subscription_count
           FROM publications p
           LEFT JOIN subscriptions s ON s.publication_id = p.id
           WHERE p.vendor_id = $1
           GROUP BY p.id
           ORDER BY active_subscription_count DESC, p.name
           LIMIT 5`,
          [vendorId],
        ),
      ]);
      res.json({
        publications: analytics.rows,
        total_active_apartment_subscriptions:
          totals.rows[0].total_active_apartment_subscriptions,
        publication_type_breakdown: {
          newspapers: totals.rows[0].newspapers,
          magazines: totals.rows[0].magazines,
        },
        most_popular: popular.rows,
      });
    } catch (error) {
      console.error("Error fetching vendor analytics:", error);
      res.status(500).json({ error: "Failed to fetch vendor analytics" });
    }
  },
);

// Endpoint to view list of users
app.get(
  "/api/users",
  authenticateToken,
  authorizeRoles("admin"),
  async (req, res) => {
    try {
      const result = await pool.query(
        `
      SELECT id, email, role, apartment_id
      FROM users
      ORDER BY id;
      `,
      );

      res.json(result.rows);
    } catch (error) {
      console.log("Error fetching users:", error);

      res.status(500).json({
        error: "Failed to fetch users",
      });
    }
  },
);

async function startServer() {
  try {
    await redisClient.connect();

    app.listen(PORT, () => {
      console.log(`Server running on http://localhost:${PORT}`);
    });
  } catch (error) {
    console.log("Failed to start server:", error);
  }
}

if (require.main === module) {
  startServer();
}

module.exports = {
  app,
  pool,
  redisClient,
  startServer,
};
