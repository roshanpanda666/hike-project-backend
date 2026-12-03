const fs=require("fs")
const path=require("path")
const crypto=require("crypto")
const multer=require("multer")

// Uploaded images are stored on disk under uploads/<folder>/ and served at /uploads/<folder>/<file>.
const UPLOAD_ROOT=path.join(__dirname,"..","uploads")
const MAX_BYTES=5*1024*1024 // 5 MB

const TYPES={"image/jpeg":"jpg","image/png":"png","image/webp":"webp","image/gif":"gif"}

// first bytes of each format: the browser's content type can lie, the file's bytes cannot
const SIGNATURES={
    jpg:b=>b[0]===0xff && b[1]===0xd8 && b[2]===0xff,
    png:b=>b.subarray(0,8).equals(Buffer.from([0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a])),
    gif:b=>b.subarray(0,6).toString("latin1")==="GIF87a" || b.subarray(0,6).toString("latin1")==="GIF89a",
    webp:b=>b.subarray(0,4).toString("latin1")==="RIFF" && b.subarray(8,12).toString("latin1")==="WEBP",
}

function httpError(statusCode,message){
    const error=new Error(message)
    error.statusCode=statusCode
    return error
}

// Returns [multerMiddleware, verifyMiddleware] for one image in the form field "photo".
// After them, req.file.url is the public path of the saved image.
function imageUpload(folder){
    const dir=path.join(UPLOAD_ROOT,folder)
    fs.mkdirSync(dir,{recursive:true})

    const receive=multer({
        storage:multer.diskStorage({
            destination:dir,
            // random name: never trust the uploaded file name
            filename:(req,file,cb)=>cb(null,`${crypto.randomUUID()}.${TYPES[file.mimetype]}`),
        }),
        limits:{fileSize:MAX_BYTES,files:1,fields:5},
        fileFilter:(req,file,cb)=>{
            if(TYPES[file.mimetype]) return cb(null,true)
            cb(httpError(400,"Only JPEG, PNG, WebP or GIF images can be uploaded"))
        },
    }).single("photo")

    async function verify(req,res,next){
        if(!req.file){
            return res.status(400).json({message:"Attach an image in the 'photo' field"})
        }
        const head=Buffer.alloc(12)
        const handle=await fs.promises.open(req.file.path,"r")
        try { await handle.read(head,0,12,0) } finally { await handle.close() }

        const ext=path.extname(req.file.filename).slice(1)
        if(!SIGNATURES[ext](head)){
            await fs.promises.unlink(req.file.path).catch(()=>{})
            return res.status(400).json({message:"That file is not a valid image"})
        }
        req.file.url=`/uploads/${folder}/${req.file.filename}`
        next()
    }

    return [receive,verify]
}

// Deletes a previously uploaded file by its public URL. Ignores anything outside uploads/.
async function removeUpload(url){
    if(typeof url!=="string" || !url.startsWith("/uploads/")) return
    const file=path.resolve(UPLOAD_ROOT,url.slice("/uploads/".length))
    if(!file.startsWith(UPLOAD_ROOT+path.sep)) return
    await fs.promises.unlink(file).catch(()=>{})
}

module.exports={imageUpload,removeUpload,UPLOAD_ROOT,MAX_BYTES}
