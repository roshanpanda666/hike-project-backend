// Central error handler. Express 5 forwards errors thrown in async handlers here,
// so controllers do not need their own try/catch.
module.exports=(err,req,res,next)=>{
    if(err.name==="CastError"){
        return res.status(400).json({message:`invalid ${err.path}: ${err.value}`})
    }
    if(err.name==="ValidationError"){
        return res.status(400).json({message:err.message})
    }
    if(err.code===11000){
        const field=Object.keys(err.keyValue || {})[0] || "value"
        return res.status(409).json({message:`${field} already exists`})
    }
    if(err.name==="MulterError"){
        const message=err.code==="LIMIT_FILE_SIZE" ? "Image is too large (max 5 MB)" : `Upload error: ${err.message}`
        return res.status(err.code==="LIMIT_FILE_SIZE" ? 413 : 400).json({message})
    }
    if(err.type==="entity.parse.failed"){
        return res.status(400).json({message:"invalid JSON body"})
    }
    if(err.statusCode && err.statusCode<500){
        return res.status(err.statusCode).json({message:err.message})
    }

    console.error(err)
    return res.status(500).json({message:"server error"})
}
