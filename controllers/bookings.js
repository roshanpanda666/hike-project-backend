const User=require("../model/user")
const Hike=require("../model/hike")
const {isObjectId}=require("../middleware/validateId")

// POST /api/users/:id/hikes   body: { hikeId, booked?, paid? }
// Adds a hike to the user and the user to the hike's peoplecoming.
exports.addHike=async(req,res)=>{
    const userid=req.params.id
    const {hikeId,booked,paid}=req.body || {}

    if(!isObjectId(hikeId)){
        return res.status(400).json({message:"a valid hikeId is required in the body"})
    }

    const hike=await Hike.exists({_id:hikeId})
    if(!hike){
        return res.status(404).json({message:"hike not found"})
    }

    // match only users that do NOT already have this hike, so the same hike is never added twice
    const user=await User.findOneAndUpdate(
        {_id:userid,"hikes.hike":{$ne:hikeId}},
        {$push:{hikes:{hike:hikeId,booked:booked ?? false,paid:paid ?? false}}},
        {returnDocument:"after",runValidators:true}
    ).populate("hikes.hike")

    if(!user){
        const exists=await User.exists({_id:userid})
        if(!exists){
            return res.status(404).json({message:"user not found"})
        }
        return res.status(409).json({message:`hike already added; use PATCH /api/users/${userid}/hikes/${hikeId} to change it`})
    }

    await Hike.findByIdAndUpdate(hikeId,{$addToSet:{peoplecoming:userid}})

    return res.status(201).json({message:"hike added to user",data:user.hikes})
}

// PATCH /api/users/:id/hikes/:hikeId   body: any of { booked, paid, completed }
exports.updateHike=async(req,res)=>{
    const {id,hikeId}=req.params
    const body=req.body || {}

    const update={}
    for(const field of ["booked","paid","completed"]){
        if(body[field]!==undefined){
            if(typeof body[field]!=="boolean"){
                return res.status(400).json({message:`${field} must be true or false`})
            }
            update[`hikes.$.${field}`]=body[field]
        }
    }
    if(Object.keys(update).length===0){
        return res.status(400).json({message:"send at least one of booked, paid, completed"})
    }

    const user=await User.findOneAndUpdate(
        {_id:id,"hikes.hike":hikeId},
        {$set:update},
        {returnDocument:"after",runValidators:true}
    ).populate("hikes.hike")
    if(!user){
        return res.status(404).json({message:"hike is not in this user's hikes"})
    }
    return res.status(200).json({message:"hike updated",data:user.hikes})
}
