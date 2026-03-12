const userModel = require("../src/models/user.model");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const sendEmail = require("../src/utils/sendEmail");

/* ================= REGISTER ================= */

const userRegisterController = async (req, res) => {
  try {
    const { email, name, password } = req.body;

    const existingUser = await userModel.findOne({ email });

    if (existingUser) {
      return res.status(400).json({ message: "Email already exists" });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const newUser = await userModel.create({
      email,
      name,
      password: hashedPassword  // ← was saving plain password, fixed
    });

    await sendEmail(
      email,
      "Welcome to EasyPay App",
      `Hello ${name}, your account has been successfully created!`
    );

    const token = jwt.sign(
      { _id: newUser._id },
      process.env.JWT_SECRET,
      { expiresIn: "1h" }
    );

    res.cookie("token", token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict"
    });

    return res.status(201).json({
      user: {
        _id: newUser._id,
        email: newUser.email,
        name: newUser.name
      },
      token
    });

  } catch (error) {
    console.error(error);
    return res.status(500).json({ message: error.message });
  }
};


/* ================= LOGIN ================= */

const userLoginController = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ message: "Email and password are required" });
    }

    const user = await userModel.findOne({ email }).select("+password");

    if (!user) {
      return res.status(400).json({ message: "Invalid credentials" });
    }

    const isMatch = await bcrypt.compare(password, user.password);

    if (!isMatch) {
      return res.status(400).json({ message: "Invalid credentials" });
    }

    const token = jwt.sign(
      { _id: user._id },
      process.env.JWT_SECRET,
      { expiresIn: "1h" }
    );

    res.cookie("token", token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict"
    });

    return res.status(200).json({
      user: {
        _id: user._id,
        email: user.email,
        name: user.name
      },
      token
    });

  } catch (error) {
    console.error("LOGIN ERROR:", error);
    return res.status(500).json({ message: error.message });
  }
};


/* ================= LOGOUT ================= */

// In-memory blacklist — replace with Redis in production
const tokenBlacklist = new Set();

const userLogoutController = async (req, res) => {
  try {
    // Support both cookie-based and Bearer token auth
    const token =
      req.cookies?.token ||
      req.headers?.authorization?.split(" ")[1];

    if (!token) {
      return res.status(400).json({ message: "No active session found" });
    }

    // Verify token is valid before blacklisting (don't blacklist garbage)
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    // Blacklist the token until it naturally expires
    tokenBlacklist.add(token);

    // Auto-remove from blacklist after expiry to prevent memory leak
    const expiresIn = decoded.exp * 1000 - Date.now();
    setTimeout(() => tokenBlacklist.delete(token), expiresIn);

    // Clear the cookie
    res.clearCookie("token", {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict"
    });

    return res.status(200).json({ message: "Logged out successfully" });

  } catch (error) {
    // Token already expired — still clear the cookie, treat as logged out
    if (error.name === "TokenExpiredError") {
      res.clearCookie("token");
      return res.status(200).json({ message: "Session already expired" });
    }
    console.error("LOGOUT ERROR:", error);
    return res.status(500).json({ message: error.message });
  }
};

// Export blacklist so auth middleware can check it
module.exports = {
  userRegisterController,
  userLoginController,
  userLogoutController,
  tokenBlacklist
};