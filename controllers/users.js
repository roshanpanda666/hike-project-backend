const User=require("../model/user")
const {findSimilarUsers}=require("../services/similarity")
const {removeUpload}=require("../middleware/upload")

// GET /api/users/:id
// Other users' email and phone number are never returned; only your own.
exports.getUser=async(req,res)=>{
    const isSelf=req.params.id===req.user.id
    const user=await User.findById(req.params.id)
        .select(isSelf ? "" : "-email -number")
        .populate("hikes.hike","name location difficulty terrain hiketype startdate enddate photos")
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

// PATCH /api/users/:id   body: any of { name, bio, homeLocation, experience }
const PROFILE_FIELDS=["name","bio","homeLocation","experience"]
exports.updateProfile=async(req,res)=>{
    const update={}
    for(const field of PROFILE_FIELDS){
        const value=(req.body || {})[field]
        if(value===undefined) continue
        if(typeof value!=="string"){
            return res.status(400).json({message:`${field} must be text`})
        }
        update[field]=value
    }
    if(Object.keys(update).length===0){
        return res.status(400).json({message:`send at least one of: ${PROFILE_FIELDS.join(", ")}`})
    }
    if(update.name!==undefined && !update.name.trim()){
        return res.status(400).json({message:"name cannot be empty"})
    }

    const user=await User.findByIdAndUpdate(req.params.id,{$set:update},{returnDocument:"after",runValidators:true})
    if(!user){
        return res.status(404).json({message:"user not found"})
    }
    return res.status(200).json({message:"profile updated",data:user})
}

// POST /api/users/:id/avatar   multipart field "photo"
exports.uploadAvatar=async(req,res)=>{
    const old=await User.findByIdAndUpdate(req.params.id,{$set:{avatar:req.file.url}})
    if(!old){
        await removeUpload(req.file.url)
        return res.status(404).json({message:"user not found"})
    }
    await removeUpload(old.avatar) // replace: the previous picture is deleted
    return res.status(200).json({message:"avatar updated",data:{avatar:req.file.url}})
}

// DELETE /api/users/:id/avatar
exports.removeAvatar=async(req,res)=>{
    const old=await User.findByIdAndUpdate(req.params.id,{$set:{avatar:""}})
    if(!old){
        return res.status(404).json({message:"user not found"})
    }
    await removeUpload(old.avatar)
    return res.status(200).json({message:"avatar removed"})
}
