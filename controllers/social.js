const User=require("../model/user")
const {isObjectId}=require("../middleware/validateId")

// POST /api/users/:id/following   body: { userId }
// The user in the URL follows userId.
exports.follow=async(req,res)=>{
    const currentId=req.params.id
    const {userId:targetId}=req.body || {}

    if(!isObjectId(targetId)){
        return res.status(400).json({message:"a valid userId is required in the body"})
    }
    if(currentId===targetId){
        return res.status(400).json({message:"You cannot follow yourself."})
    }

    // check the target first, so a missing target does not leave a half-done follow
    const target=await User.findByIdAndUpdate(targetId,{$addToSet:{follower:currentId}})
    if(!target){
        return res.status(404).json({message:"user to follow not found"})
    }

    const current=await User.findByIdAndUpdate(currentId,
        {$addToSet:{following:targetId}},
        {returnDocument:"after"}
    ).populate("following")

    return res.status(200).json({message:"now following",data:current.following})
}

// GET /api/users/:id/followers
exports.getFollowers=async(req,res)=>{
    const user=await User.findById(req.params.id).populate("follower")
    if(!user){
        return res.status(404).json({message:"user not found"})
    }
    return res.status(200).json({message:"followers found",data:user.follower,count:user.follower.length})
}

// GET /api/users/:id/following
exports.getFollowing=async(req,res)=>{
    const user=await User.findById(req.params.id).populate("following")
    if(!user){
        return res.status(404).json({message:"user not found"})
    }
    return res.status(200).json({message:"following found",data:user.following,count:user.following.length})
}
