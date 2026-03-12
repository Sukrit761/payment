const userModel = require("../models/user.model");
const jwt = require("jsonwebtoken");
const emailService = require("../utils/sendEmail");



async function authMiddleware(req, res, next) {
    const token = req.cookies.token || req.headers.authorization?.split(" ")[1];
    console.log("AUTH HEADER:", req.headers.authorization);
console.log("TOKEN:", token);
    if (!token) {
        return res.status(401).json({ message: "Unauthorized" });
    }
    try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await userModel.findById(decoded._id);
    console.log("Decoded:", decoded);
    console.log("User:", user);
    if (!user) {
        return res.status(401).json({ message: "Unauthorized" });
    }

    req.user = user;
    next(); 
    }catch(error){
        return res.status(401).json({ message: "Unauthorized" });
    }
}

async function authSystemUserMiddleware(req, res, next) {
    const token = req.cookies.token || req.headers.authorization?.split(" ")[1];

    if (!token) {
        return res.status(401).json({ message: "Unauthorized" });
    }
    try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await userModel.findById(decoded._id).select("+systemUser");

    if(!user.systemUser){
        return res.status(403).json({ message: "Forbidden User" });
    }

    req.user = user;
    return next();

    }catch(err){
        return res.status(401).json({ message: "Unauthorized" });
    }
}
module.exports = {authMiddleware,authSystemUserMiddleware};