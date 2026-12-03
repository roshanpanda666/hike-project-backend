const express=require("express")

const router=express.Router()

const { createuser, edithikearray, specificuser, similaritysearch, followersandfollowing, getallfollowersandfollowing, doapost, getallpost,hikecompleted,editpost,deleteapost,editexperience }=require("../controllers/user")
const authcontroller=require("../controllers/authcontroller")
const { protect, restrictToSelf }=authcontroller

// public routes
router.post("/create",createuser)

router.post("/signup",authcontroller.signup)

router.post("/login",authcontroller.login)

// read routes: must be logged in
router.get("/find/:id",protect,specificuser)

router.get("/findsimilaruser/:id",protect,similaritysearch)

router.get("/findfollowerof/:id",protect,getallfollowersandfollowing)

router.get("/getallpost/:id",protect,getallpost)

// write routes: must be logged in, and :id must be the logged-in user
router.patch("/edithike/:id",protect,restrictToSelf,edithikearray)

router.patch("/increasefollowingof/:id",protect,restrictToSelf,followersandfollowing)

router.patch("/doapost/:id",protect,restrictToSelf,doapost)

router.patch("/hikecompleted/:id",protect,restrictToSelf,hikecompleted)

router.patch("/editpost/:id",protect,restrictToSelf,editpost)

router.patch("/deletepost/:id",protect,restrictToSelf,deleteapost)

router.patch("/edituserexp/:id",protect,restrictToSelf,editexperience)

module.exports=router
