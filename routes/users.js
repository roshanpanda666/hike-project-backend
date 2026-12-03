const express=require("express")
const {protect,restrictToSelf}=require("../middleware/auth")
const validateId=require("../middleware/validateId")
const {getUser,getSimilarUsers,updateExperience}=require("../controllers/users")
const {follow,getFollowers,getFollowing}=require("../controllers/social")
const postsRouter=require("./posts")
const bookingsRouter=require("./bookings")

const router=express.Router()

router.param("id",validateId)

// profile
router.get("/:id",protect,getUser)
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
