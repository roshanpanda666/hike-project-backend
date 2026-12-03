const express=require("express")
const {protect}=require("../middleware/auth")
const validateId=require("../middleware/validateId")
const {createHike,getHikes,getHike,updateHike,deleteHike}=require("../controllers/hikes")

const router=express.Router()

router.param("id",validateId)

router.route("/")
    .get(protect,getHikes)
    .post(protect,createHike)

router.route("/:id")
    .get(getHike)
    .patch(protect,updateHike)
    .delete(protect,deleteHike)

module.exports=router
