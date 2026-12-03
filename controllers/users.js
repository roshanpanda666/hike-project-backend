const User=require("../model/user")
const {findSimilarUsers}=require("../services/similarity")

// GET /api/users/:id
exports.getUser=async(req,res)=>{
    const user=await User.findById(req.params.id).populate("hikes.hike")
    if(!user){
        return res.status(404).json({message:"user not found"})
    }
    return res.status(200).json({message:"user found",data:user})
}

// GET /api/users/:id/similar?limit=10&page=1
// Other users ranked by shared hikes, similar hikes, mutual follows and experience level.
exports.getSimilarUsers=async(req,res)=>{
    const limit=req.query.limit===undefined ? 10 : Number(req.query.limit)
    const page=req.query.page===undefined ? 1 : Number(req.query.page)
    if(!Number.isInteger(limit) || limit<1 || limit>50){
        return res.status(400).json({message:"limit must be a whole number from 1 to 50"})
    }
    if(!Number.isInteger(page) || page<1){
        return res.status(400).json({message:"page must be a whole number from 1"})
    }

    const result=await findSimilarUsers(req.params.id,{limit,page})
    if(!result){
        return res.status(404).json({message:"user not found"})
    }
    return res.status(200).json({
        message:result.basis==="similar" ? "similar users found" : "no similar users yet; showing popular hikers",
        basis:result.basis,
        data:result.data,
        count:result.data.length,
        total:result.total,
        page,
        limit,
    })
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
