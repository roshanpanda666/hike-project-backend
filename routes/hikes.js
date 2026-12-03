const express=require("express")
const {protect}=require("../middleware/auth")
const validateId=require("../middleware/validateId")
const {createHike,getHikes,getHike,updateHike,deleteHike,requireHikeMember,addPhoto,deletePhoto}=require("../controllers/hikes")
const {imageUpload}=require("../middleware/upload")

const router=express.Router()

router.param("id",validateId)
router.param("photoId",validateId)

router.route("/")
    .get(protect,getHikes)
    .post(protect,createHike)

router.route("/:id")
    .get(getHike)
    .patch(protect,updateHike)
    .delete(protect,deleteHike)

// photos: login and membership are checked before the file is accepted
router.post("/:id/photos",protect,requireHikeMember,...imageUpload("hikes"),addPhoto)
router.delete("/:id/photos/:photoId",protect,deletePhoto)

module.exports=router
