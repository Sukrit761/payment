require('dotenv').config()

const app = require('./src/app')
const connectDB = require('./src/config/db')

connectDB()

// Root route
app.get("/", (req, res) => {
  res.send("Payment Backend API Running 🚀")
})

// Health check route
app.get("/health", (req, res) => {
  res.json({
    service: "payment-backend",
    status: "running"
  })
})

const PORT = process.env.PORT || 3000

app.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`)
})