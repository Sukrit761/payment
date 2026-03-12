const mongoose = require("mongoose");

const ledgerSchema = new mongoose.Schema({
    account: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "account",
        required: [true, "account is required"],
        index: true,
        immutable: true
    },
    amount: {
        type: Number,
        required: [true, "amount is required"],
        min: [0, "amount must be greater than 0"],
        immutable: true,
    },
    transactions:{
        type:[mongoose.Schema.Types.ObjectId],
        ref:"transaction",
        required:[true,"transactions is required"],
        index:true,
        immutable:true
    },
    type:{
        type:String,
        required:[true,"type is required"],
        enum:{
            values:["CREDIT","DEBIT"],
            message:"type must be one of the following: income,expense"
        },
        default:"income",
        immutable:true
    }
}, {
    timestamps: true
})



function preventLedgerModification(next) {
  return next(new Error("Ledger is immutable"));
}

// Allow creation but prevent modification
// Allow creation but prevent modification
ledgerSchema.pre("save", function () {
  if (!this.isNew) {
    throw new Error("Ledger is immutable");
  }
});

ledgerSchema.pre("updateOne", function () {
  throw new Error("Ledger is immutable");
});

ledgerSchema.pre("updateMany", function () {
  throw new Error("Ledger is immutable");
});

ledgerSchema.pre("findOneAndUpdate", function () {
  throw new Error("Ledger is immutable");
});

ledgerSchema.pre("deleteOne", function () {
  throw new Error("Ledger is immutable");
});

ledgerSchema.pre("deleteMany", function () {
  throw new Error("Ledger is immutable");
});

const ledgerModel = mongoose.model("ledger", ledgerSchema);

module.exports = ledgerModel;