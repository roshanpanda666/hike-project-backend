// Rejects ids that are not 24-character hex MongoDB ObjectIds with 400,
// instead of letting Mongoose throw a CastError deep inside a query.
const isObjectId=value=>typeof value==="string" && /^[a-f\d]{24}$/i.test(value)

// Use with router.param("id", validateId)
function validateId(req,res,next,value,name){
    if(!isObjectId(value)){
        return res.status(400).json({message:`invalid ${name}: ${value}`})
    }
    next()
}

module.exports=validateId
module.exports.isObjectId=isObjectId
