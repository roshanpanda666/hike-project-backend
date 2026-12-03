const mongoose=require("mongoose")


//hike schema
const hikeshema=new mongoose.Schema({
    name:String,
    startdate:Date,
    enddate:Date,
    difficulty:String,
    location:String,
    instructor:String,
    terrain:String,
    hiketype:String,
    peoplecoming:[{
    type:mongoose.Schema.Types.ObjectId,
    ref:"users",
    default:[],
    }],
    // photos uploaded by people on this hike
    photos:[{
        url:{type:String,required:true},   // public path, e.g. /uploads/hikes/<uuid>.jpg
        user:{type:mongoose.Schema.Types.ObjectId,ref:"users",required:true},
        caption:{type:String,trim:true,maxlength:200,default:""},
        createdAt:{type:Date,default:Date.now},
    }],
})
const Hike=mongoose.model("hikes",hikeshema)

module.exports =Hike