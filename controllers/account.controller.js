const accountModel = require("../src/models/account.model");

async function createAccountController(req, res) {
    try {
        const { currency, status } = req.body;

        const account = await accountModel.create({
            user: req.user._id,   // get user from JWT
            currency,
            status
        });

        return res.status(201).json(account);
    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
}

async function getUserAccountsController(req, res) {
    const accounts = await accountModel.find({ user: req.user._id });
    res.status(200).json({accounts});
}
async function getAccountBalanceController(req, res) {
    const {accountId} = req.params;
    const account = await accountModel.findById({
        _id:accountId,
        user:req.user._id
});
   if(!account){
       return res.status(404).json({message:"Account not found"});
   }
   const balance = await account.getBalance();
   res.status(200).json({accountId,balance});
}

module.exports = { createAccountController,getUserAccountsController,getAccountBalanceController };