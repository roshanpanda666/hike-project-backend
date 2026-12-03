const User=require("../model/user")

// GET /api/users/:id
exports.getUser=async(req,res)=>{
    const user=await User.findById(req.params.id).populate("hikes.hike")
    if(!user){
        return res.status(404).json({message:"user not found"})
    }
    return res.status(200).json({message:"user found",data:user})
}

// GET /api/users/:id/similar
// Other users who have at least one hike in common with this user.
exports.getSimilarUsers=async(req,res)=>{
    const userid=req.params.id

    const exists=await User.exists({_id:userid})
    if(!exists){
        return res.status(404).json({message:"user not found"})
    }

    // flat array of this user's hike ids
    const hikeIds=await User.distinct("hikes.hike",{_id:userid})
    if(hikeIds.length===0){
        return res.status(200).json({message:"user has no hikes",data:[],count:0})
    }

    const similar=await User.find({
        _id:{$ne:userid},
        "hikes.hike":{$in:hikeIds}
    }).populate("hikes.hike")

    return res.status(200).json({message:"similar users found",data:similar,count:similar.length})
}

// PATCH /api/users/:id/experience   body: { experience }
exports.updateExperience=async(req,res)=>{
    const {experience}=req.body || {}
    if(!experience){
        return res.status(400).json({message:"experience is required"})
    }

    const user=await User.findByIdAndUpdate(req.params.id,
        {$set:{experience}},
        {returnDocument:"after",runValidators:true}
    )
    if(!user){
        return res.status(404).json({message:"user not found"})
    }
    return res.status(200).json({message:"experience updated",data:user})
}
