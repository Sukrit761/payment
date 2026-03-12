const mongoose = require("mongoose");
const transactionModel = require("../src/models/transaction.model");
const ledgerModel = require("../src/models/ledger.model");
const accountModel = require("../src/models/account.model");
const userModel = require("../src/models/user.model");
const emailService = require("../src/utils/sendEmail");


async function createTransaction(req, res) {
  const { fromAccount, toAccount, amount, idempotencyKey } = req.body;

  // ─── 1️⃣ Missing fields ───────────────────────────────────────────────────────
  if (!fromAccount || !toAccount || !amount || !idempotencyKey) {
    return res.status(400).json({ message: "Missing required fields" });
  }

  // ─── 2️⃣ Validate Amount ──────────────────────────────────────────────────────
  const parsedAmount = Number(amount);

  if (isNaN(parsedAmount) || parsedAmount <= 0) {
    return res.status(400).json({ message: "Amount must be a positive number" });
  }

  if (!Number.isFinite(parsedAmount)) {
    return res.status(400).json({ message: "Amount is invalid" });
  }

  // Cap to 2 decimal places to avoid floating point manipulation (e.g. 0.001 paise)
  if (parseFloat(parsedAmount.toFixed(2)) !== parsedAmount) {
    return res.status(400).json({ message: "Amount must have at most 2 decimal places" });
  }

  const MAX_TRANSFER_LIMIT = 1_000_000; // ₹10 lakh per transaction
  if (parsedAmount > MAX_TRANSFER_LIMIT) {
    return res.status(400).json({ message: `Amount exceeds maximum transfer limit of ₹${MAX_TRANSFER_LIMIT}` });
  }

  // ─── 1️⃣ Prevent Self Transfer ────────────────────────────────────────────────
  if (fromAccount === toAccount) {
    return res.status(400).json({ message: "Cannot transfer to the same account" });
  }

  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    const existingTransaction = await transactionModel.findOne(
      { idempotencyKey },
      null,
      { session }
    );

    if (existingTransaction) {
      await session.abortTransaction();
      return res.status(200).json({
        message: "Transaction already processed",
        transaction: existingTransaction
      });
    }

    const fromAccountData = await accountModel.findOneAndUpdate(
      { _id: fromAccount, status: "active" },
      { $set: {} },
      { session, returnDocument: "after" }
    );

    const toAccountData = await accountModel.findOneAndUpdate(
      { _id: toAccount, status: "active" },
      { $set: {} },
      { session, returnDocument: "after" }
    );

    if (!fromAccountData || !toAccountData) {
      throw new Error("Invalid or inactive account");
    }

    // ─── 4️⃣ Ownership Check ───────────────────────────────────────────────────
    // req.user must be set by your auth middleware (e.g. JWT)
    const requestingUserId = req.user._id.toString();

    if (fromAccountData.user.toString() !== requestingUserId) {
      throw Object.assign(new Error("Unauthorized: You do not own this account"), { status: 403 });
    }

    // Extra: prevent transferring TO your own other account if business rules require
    // (comment out the block below if same-user multi-account transfers are allowed)
    if (toAccountData.user.toString() === requestingUserId) {
      throw Object.assign(new Error("Unauthorized: Cannot transfer to your own account"), { status: 403 });
    }

    const balanceResult = await ledgerModel.aggregate([
      { $match: { account: fromAccountData._id } },
      {
        $group: {
          _id: null,
          balance: {
            $sum: {
              $cond: [{ $eq: ["$type", "CREDIT"] }, "$amount", { $multiply: ["$amount", -1] }]
            }
          }
        }
      }
    ]).session(session);

    const balance = balanceResult[0]?.balance ?? 0;

    if (balance < parsedAmount) {
      throw new Error("Insufficient balance");
    }

    const [transaction] = await transactionModel.create(
      [{ fromAccount, toAccount, amount: parsedAmount, idempotencyKey, status: "pending" }],
      { session }
    );

    await ledgerModel.create(
      [
        { account: fromAccount, amount: parsedAmount, type: "DEBIT",  transactions: [transaction._id] },
        { account: toAccount,   amount: parsedAmount, type: "CREDIT", transactions: [transaction._id] }
      ],
      { session, ordered: true }
    );

    transaction.status = "completed";
    await transaction.save({ session });

    await session.commitTransaction();

    setImmediate(async () => {
      try {
        const [fromUser, toUser] = await Promise.all([
          userModel.findById(fromAccountData.user),
          userModel.findById(toAccountData.user)
        ]);
        await Promise.all([
          emailService(fromUser.email, "Debit Alert",  `₹${parsedAmount} has been debited from your account`),
          emailService(toUser.email,   "Credit Alert", `₹${parsedAmount} has been credited to your account`)
        ]);
      } catch (emailErr) {
        console.error("Email notification failed:", emailErr);
      }
    });

    return res.status(201).json({
      message: "Transaction successful",
      transactionId: transaction._id
    });

  } catch (err) {
    await session.abortTransaction();
    return res.status(err.status ?? 400).json({ message: err.message });
  } finally {
    session.endSession();
  }
}


// ─── Transaction History ───────────────────────────────────────────────────────

async function getTransactionHistory(req, res) {
  const { accountId } = req.params;
  const {
    page      = 1,
    limit     = 10,
    type,
    status,
    startDate,
    endDate
  } = req.query;

  try {
    const account = await accountModel.findById(accountId);
    if (!account) {
      return res.status(404).json({ message: "Account not found" });
    }

    // ─── 4️⃣ Ownership Check ───────────────────────────────────────────────────
    if (account.user.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: "Unauthorized: You do not own this account" });
    }

    const filter = {
      $or: [{ fromAccount: accountId }, { toAccount: accountId }]
    };

    if (status) filter.status = status;

    if (startDate || endDate) {
      filter.createdAt = {};
      if (startDate) filter.createdAt.$gte = new Date(startDate);
      if (endDate)   filter.createdAt.$lte = new Date(endDate);
    }

    const skip = (Number(page) - 1) * Number(limit);

    const [transactions, total] = await Promise.all([
      transactionModel
        .find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(Number(limit))
        .populate("fromAccount", "accountNumber")
        .populate("toAccount",   "accountNumber")
        .lean(),
      transactionModel.countDocuments(filter)
    ]);

    const annotated = transactions.map((tx) => ({
      ...tx,
      direction: tx.fromAccount._id.toString() === accountId ? "DEBIT" : "CREDIT"
    }));

    const filtered = type
      ? annotated.filter((tx) => tx.direction === type.toUpperCase())
      : annotated;

    return res.status(200).json({
      data: filtered,
      pagination: {
        total,
        page:       Number(page),
        limit:      Number(limit),
        totalPages: Math.ceil(total / Number(limit))
      }
    });

  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
}


// ─── Single Transaction Detail ────────────────────────────────────────────────

async function getTransactionById(req, res) {
  const { transactionId } = req.params;

  try {
    const transaction = await transactionModel
      .findById(transactionId)
      .populate("fromAccount", "accountNumber user")
      .populate("toAccount",   "accountNumber user")
      .lean();

    if (!transaction) {
      return res.status(404).json({ message: "Transaction not found" });
    }

    // ─── 4️⃣ Ownership Check ───────────────────────────────────────────────────
    const requestingUserId = req.user._id.toString();
    const isFromUser = transaction.fromAccount.user.toString() === requestingUserId;
    const isToUser   = transaction.toAccount.user.toString()   === requestingUserId;

    if (!isFromUser && !isToUser) {
      return res.status(403).json({ message: "Unauthorized: You are not a party to this transaction" });
    }

    const ledgerEntries = await ledgerModel
      .find({ transactions: transactionId })
      .lean();

    return res.status(200).json({ data: { ...transaction, ledgerEntries } });

  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
}


module.exports = { createTransaction, getTransactionHistory, getTransactionById };