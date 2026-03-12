const { Router } = require("express");

const { authMiddleware } = require("../src/middleware/auth.middleware");

const {
  createTransaction,
  getTransactionHistory,
  getTransactionById
} = require("../controllers/transaction.controller");

const transactionRoutes = Router();


// ─── Create Transaction ─────────────────────────
transactionRoutes.post("/", authMiddleware, createTransaction);


// ─── Transaction History for an Account ─────────
transactionRoutes.get(
  "/history/:accountId",
  authMiddleware,
  getTransactionHistory
);


// ─── Single Transaction Details ─────────────────
transactionRoutes.get(
  "/:transactionId",
  authMiddleware,
  getTransactionById
);


// ─── System Initial Funds (optional future use) ─
transactionRoutes.post(
  "/system/initial-funds",
  authMiddleware
);

module.exports = transactionRoutes;