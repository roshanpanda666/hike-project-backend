const express=require("express")
const {protect,restrictToSelf}=require("../middleware/auth")
const validateId=require("../middleware/validateId")
const {addHike,updateHike}=require("../controllers/bookings")

// mounted at /api/users/:id/hikes; mergeParams gives access to :id
const router=express.Router({mergeParams:true})

router.param("hikeId",validateId)

router.post("/",protect,restrictToSelf,addHike)
router.patch("/:hikeId",protect,restrictToSelf,updateHike)

module.exports=router
