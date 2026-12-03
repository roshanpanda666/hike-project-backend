const Hike=require("../model/hike")
const User=require("../model/user")
const {removeUpload}=require("../middleware/upload")

// public fields of the people on a hike (never email or phone)
const PERSON_FIELDS="name experience avatar bio"

// fields a client may set; peoplecoming is managed by POST /api/users/:id/hikes
const HIKE_FIELDS=["name","startdate","enddate","difficulty","location","instructor","terrain","hiketype"]

function pickHikeFields(body){
    const data={}
    for(const field of HIKE_FIELDS){
        if(body && body[field]!==undefined) data[field]=body[field]
    }
    return data
}

// POST /api/hikes
exports.createHike=async(req,res)=>{
    const data=pickHikeFields(req.body)
    if(Object.keys(data).length===0){
        return res.status(400).json({message:`send at least one of: ${HIKE_FIELDS.join(", ")}`})
    }
    const hike=await Hike.create(data)
    return res.status(201).json({message:"hike created",data:hike})
}

// GET /api/hikes?location=...&difficulty=...   (query string filters)
exports.getHikes=async(req,res)=>{
    const hikes=await Hike.find(req.query).populate("peoplecoming",PERSON_FIELDS)
    return res.status(200).json({message:"hikes found",data:hikes,count:hikes.length})
}

// GET /api/hikes/:id
exports.getHike=async(req,res)=>{
    const hike=await Hike.findById(req.params.id)
        .populate("peoplecoming",PERSON_FIELDS)
        .populate("photos.user","name avatar")
    if(!hike){
        return res.status(404).json({message:"hike not found"})
    }
    return res.status(200).json({message:"hike found",data:hike})
}

// PATCH /api/hikes/:id
exports.updateHike=async(req,res)=>{
    const data=pickHikeFields(req.body)
    if(Object.keys(data).length===0){
        return res.status(400).json({message:`send at least one of: ${HIKE_FIELDS.join(", ")}`})
    }
    const hike=await Hike.findByIdAndUpdate(req.params.id,{$set:data},{returnDocument:"after",runValidators:true})
    if(!hike){
        return res.status(404).json({message:"hike not found"})
    }
    return res.status(200).json({message:"hike updated",data:hike})
}

// DELETE /api/hikes/:id
// Also removes the hike from every user's hikes list.
exports.deleteHike=async(req,res)=>{
    const hike=await Hike.findByIdAndDelete(req.params.id)
    if(!hike){
        return res.status(404).json({message:"hike not found"})
    }
    await User.updateMany({"hikes.hike":hike._id},{$pull:{hikes:{hike:hike._id}}})
    await Promise.all((hike.photos || []).map(p=>removeUpload(p.url)))
    return res.status(200).json({message:"hike deleted"})
}

// Only people who have this hike in their hikes list may add photos to it. Runs before the upload.
exports.requireHikeMember=async(req,res,next)=>{
    const member=await User.exists({_id:req.user._id,"hikes.hike":req.params.id})
    if(!member){
        const hikeExists=await Hike.exists({_id:req.params.id})
        if(!hikeExists){
            return res.status(404).json({message:"hike not found"})
        }
        return res.status(403).json({message:"Book this hike to add photos to it"})
    }
    next()
}

// POST /api/hikes/:id/photos   multipart: photo, caption?
exports.addPhoto=async(req,res)=>{
    const caption=typeof req.body?.caption==="string" ? req.body.caption.slice(0,200) : ""
    const hike=await Hike.findByIdAndUpdate(req.params.id,
        {$push:{photos:{url:req.file.url,user:req.user._id,caption}}},
        {returnDocument:"after",runValidators:true}
    ).populate("photos.user","name avatar")
    if(!hike){
        await removeUpload(req.file.url)
        return res.status(404).json({message:"hike not found"})
    }
    return res.status(201).json({message:"photo added",data:hike.photos.at(-1)})
}

// DELETE /api/hikes/:id/photos/:photoId   (only the person who uploaded it)
exports.deletePhoto=async(req,res)=>{
    const {id,photoId}=req.params
    const hike=await Hike.findOne({_id:id,"photos._id":photoId},{"photos.$":1})
    if(!hike){
        return res.status(404).json({message:"photo not found"})
    }
    const photo=hike.photos[0]
    if(String(photo.user)!==req.user.id){
        return res.status(403).json({message:"You can only delete your own photos"})
    }
    await Hike.updateOne({_id:id},{$pull:{photos:{_id:photoId}}})
    await removeUpload(photo.url)
    return res.status(200).json({message:"photo deleted"})
}
