const mongoose = require("mongoose");



const transactionSchema = new mongoose.Schema({
    fromAccount: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "account",
        required:[true,"fromAccount is required"],
        index:true
    },
    toAccount: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "account",
        required:[true,"toAccount is required"],
        index:true
    },
    status:{
        type:String,
        required:[true,"status is required"],
        enum:{
            values:["pending","completed","failed","reversed"],
            message:"status must be one of the following: pending,success,failed,reversed",
        },
        default:"pending"
    },
    amount:{
        type:Number,
        required:[true,"amount is required"],
        min:[0,"amount must be greater than 0"]
    },
    idempotencyKey:{
        type:String,
        required:[true,"idempotencyKey is required"],
        index:true,
        unique:true
    }
},{
    timestamps:true
})

const transactionModel=mongoose.model('transaction',transactionSchema)

module.exports = transactionModel;