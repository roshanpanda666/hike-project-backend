const express=require("express")
const {protect,restrictToSelf}=require("../middleware/auth")
const validateId=require("../middleware/validateId")
const {getPosts,createPost,updatePost,deletePost}=require("../controllers/posts")

// mounted at /api/users/:id/posts; mergeParams gives access to :id
const router=express.Router({mergeParams:true})

router.param("postId",validateId)

router.route("/")
    .get(protect,getPosts)
    .post(protect,restrictToSelf,createPost)

router.route("/:postId")
    .patch(protect,restrictToSelf,updatePost)
    .delete(protect,restrictToSelf,deletePost)

module.exports=router
