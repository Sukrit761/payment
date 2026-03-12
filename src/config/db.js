const mongoose = require('mongoose')

function connectDB() {
    return mongoose.connect(process.env.MONGODB_URI)
        .then(() => {
            console.log('Connected to DB')
        })
        .catch((err) => {
            console.log(err)
            process.exit(1)
        })
}

module.exports = connectDB; // ⭐ REQUIRED