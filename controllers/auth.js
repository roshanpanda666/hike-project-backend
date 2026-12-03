const jwt=require("jsonwebtoken")
const User=require("../model/user")

const signToken=id=>jwt.sign({id},process.env.JWT_SECRET,{expiresIn:process.env.JWT_EXPIRES_IN})

// POST /api/auth/signup
exports.signup=async(req,res)=>{
    // only accept profile fields; relations (hikes, follower, following, posts) are managed by their own routes
    const {name,email,password,number,experience}=req.body || {}
    const user=await User.create({name,email,password,number,experience})
    return res.status(201).json({message:"user created",token:signToken(user._id),data:user})
}

// POST /api/auth/login
exports.login=async(req,res)=>{
    const {email,password}=req.body || {}

    // strings only: blocks query operators like {"email":{"$ne":null}}
    if(typeof email!=="string" || typeof password!=="string"){
        return res.status(400).json({message:"provide an email and password"})
    }

    const user=await User.findOne({email}).select("+password")
    // same message for unknown email and wrong password, so the response does not reveal which emails exist
    if(!user || !(await user.comparePassword(password))){
        return res.status(401).json({message:"Invalid email or password"})
    }
    return res.status(200).json({message:"logged in",token:signToken(user._id)})
}

// GET /api/auth/me   (after protect) - the logged-in user, with their hikes
exports.me=async(req,res)=>{
    const user=await User.findById(req.user.id).populate("hikes.hike")
    return res.status(200).json({message:"logged in user",data:user})
}
