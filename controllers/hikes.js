const Hike=require("../model/hike")
const User=require("../model/user")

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
    const hikes=await Hike.find(req.query).populate("peoplecoming")
    return res.status(200).json({message:"hikes found",data:hikes,count:hikes.length})
}

// GET /api/hikes/:id
exports.getHike=async(req,res)=>{
    const hike=await Hike.findById(req.params.id).populate("peoplecoming")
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
    return res.status(200).json({message:"hike deleted"})
}
