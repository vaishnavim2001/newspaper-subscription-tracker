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

const pool = new Pool({
  user: process.env.DB_USER,
  host: process.env.DB_HOST,
  database: process.env.DB_NAME,
  password: process.env.DB_PASSWORD,
  port: process.env.DB_PORT,
});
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
      secure: false,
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
        secure: false,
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
      secure: false,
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
  try {
    const { apartment_id, publication_id, start_date } = req.body;

    if (!apartment_id || !publication_id || !start_date) {
      return res.status(400).json({
        error: "Apartment, publication and start date are required",
      });
    }

    if (
      req.user.role === "resident" &&
      Number(req.user.apartmentId) !== Number(apartment_id)
    ) {
      return res.status(403).json({
        error: "You can only create subscriptions for your own apartment",
      });
    }

    const result = await pool.query(
      ` 
    INSERT INTO subscriptions (
      apartment_id,
      publication_id,
      start_date,
      active)
      VALUES ($1, $2, $3, TRUE)
      RETURNING *;`,
      [apartment_id, publication_id, start_date],
    );

    res.status(201).json({
      message: "Subscription created successfully",
      subscription: result.rows[0],
    });
  } catch (error) {
    console.log("Error creating subscription", error);
    res.status(500).json({
      error: "Failed to create subscription",
    });
  }
});

app.get("/api/publications", authenticateToken, async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT *
      FROM publications
      ORDER BY id; `);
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
      const { name, type, price_monthly } = req.body;
      const result = await pool.query(
        `
      INSERT INTO publications (
      name,
      type,
      price_monthly
      ) 
      VALUES ($1, $2, $3)
      RETURNING *;`,
        [name, type, price_monthly],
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
      const { name, type, price_monthly } = req.body;

      const result = await pool.query(
        `UPDATE publications
        SET
          name = $1,
          type = $2,
          price_monthly = $3
        WHERE id = $4
        RETURNING *;
        `,
        [name, type, price_monthly, publicationId],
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
    const { email, password, apartment_id } = req.body;

    const normalizedEmail =
      typeof email === "string" ? email.trim().toLowerCase() : "";
    const apartmentId = Number(apartment_id);

    if (!normalizedEmail || !password || !apartment_id) {
      return res.status(400).json({
        error: "Email, password and apartment are required.",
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

    const passwordHash = await bcrypt.hash(password, 10);

    const result = await pool.query(
      `INSERT INTO users (
        email,
        password_hash,
        role,
        apartment_id,
        approval_status
      )
      VALUES ($1, $2, 'resident', $3, 'pending')
      RETURNING id, email, role, apartment_id, approval_status`,
      [normalizedEmail, passwordHash, apartmentId],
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
           users.apartment_id,
           apartments.unit_number,
           apartments.floor
         FROM users
         JOIN apartments ON apartments.id = users.apartment_id
         WHERE users.role = 'resident'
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
           AND role = 'resident'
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
           AND role = 'resident'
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

startServer();
