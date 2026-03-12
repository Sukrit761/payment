const express = require("express");
const {authMiddleware} = require("../src/middleware/auth.middleware");
const accountController = require("../controllers/account.controller");

const router = express.Router();

router.post("/", authMiddleware, accountController.createAccountController);
router.get("/", authMiddleware, accountController.getUserAccountsController);
//get balance
router.get("/balance/:accountId", authMiddleware, accountController.getAccountBalanceController);
module.exports = router;