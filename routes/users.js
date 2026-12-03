const express=require("express")
const {protect,restrictToSelf}=require("../middleware/auth")
const validateId=require("../middleware/validateId")
const {getUser,getSimilarUsers,updateExperience,updateProfile,uploadAvatar,removeAvatar}=require("../controllers/users")
const {imageUpload}=require("../middleware/upload")
const {follow,getFollowers,getFollowing}=require("../controllers/social")
const postsRouter=require("./posts")
const bookingsRouter=require("./bookings")

const router=express.Router()

router.param("id",validateId)

// profile
router.get("/:id",protect,getUser)
router.patch("/:id",protect,restrictToSelf,updateProfile)
router.route("/:id/avatar")
    .post(protect,restrictToSelf,...imageUpload("avatars"),uploadAvatar)
    .delete(protect,restrictToSelf,removeAvatar)
router.get("/:id/similar",protect,getSimilarUsers)
router.patch("/:id/experience",protect,restrictToSelf,updateExperience)

// followers / following
router.get("/:id/followers",protect,getFollowers)
router.route("/:id/following")
    .get(protect,getFollowing)
    .post(protect,restrictToSelf,follow)

// nested resources
router.use("/:id/posts",postsRouter)
router.use("/:id/hikes",bookingsRouter)

module.exports=router
