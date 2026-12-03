const jwt=require("jsonwebtoken")
const User=require("../model/user")

function httpError(statusCode,message){
    const error=new Error(message)
    error.statusCode=statusCode
    return error
}

// Requires a valid "Authorization: Bearer <token>" header. Sets req.user.
exports.protect=async(req,res,next)=>{
    const header=req.headers.authorization
    const token=header && header.startsWith("Bearer ") ? header.split(" ")[1] : null
    if(!token){
        return next(httpError(401,"You are not logged in, please log in to use the app"))
    }

    let decoded
    try {
        decoded=jwt.verify(token,process.env.JWT_SECRET)
    } catch {
        // TokenExpiredError or JsonWebTokenError
        return next(httpError(401,"Invalid or expired token. Please log in again."))
    }

    const currentUser=await User.findById(decoded.id)
    if(!currentUser){
        return next(httpError(401,"The user belonging to this token no longer exists."))
    }

    // Check if user changed password after the token was issued (needs a changedPasswordAfter method on the model)
    if(currentUser.changedPasswordAfter && currentUser.changedPasswordAfter(decoded.iat)){
        return next(httpError(401,"User recently changed password! Please log in again."))
    }

    req.user=currentUser
    next()
}

// Only allow a user to act on their own account: the :id in the URL must match the logged-in user.
// Use after protect, which sets req.user.
exports.restrictToSelf=(req,res,next)=>{
    if(req.params.id!==req.user.id){
        return res.status(403).json({message:"You can only change your own account"})
    }
    next()
}
