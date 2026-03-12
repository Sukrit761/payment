const mongoose = require('mongoose')
const bcrypt = require('bcryptjs')

const userSchema = new mongoose.Schema({
    email:{
        type:String,
        required:[true,"email is required"],
        trim:true,
        lowercase:true,
        match:[/^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[A-Za-z]{2,4}$/,
            "Please enter a valid email address"
        ],
        unique:[true,"email already exists"]
    },
    name:{
        type:String,
        required:[true,"name is required"],
    },
    password:{
        type:String,
        required:[true,"password is required"],
        minlength:[6,"password must be at least 6 characters"],
        select:false
    },
    systemUser:{
        type:Boolean,
        default:false,
        immutable:true,
        select:false
    }
},{
     timestamps:true 
})

userSchema.pre("save", async function () {
    const user = this;

    if (!user.isModified("password")) return;

    const salt = await bcrypt.genSalt(10);
    user.password = await bcrypt.hash(user.password, salt);
});

userSchema.methods.comparePassword = async function (password) {
    return bcrypt.compare(password, this.password)
}

const userModel=mongoose.model('user',userSchema)
    
module.exports = mongoose.model("User", userSchema);