const User=require("../model/user")

// GET /api/users/:id/posts
exports.getPosts=async(req,res)=>{
    const user=await User.findById(req.params.id).select("posts")
    if(!user){
        return res.status(404).json({message:"user not found"})
    }
    return res.status(200).json({message:"posts found",data:user.posts})
}

// POST /api/users/:id/posts   body: { content }
exports.createPost=async(req,res)=>{
    const {content}=req.body || {}
    if(!content){
        return res.status(400).json({message:"content is required"})
    }

    const user=await User.findByIdAndUpdate(req.params.id,
        {$push:{posts:{content}}},
        {returnDocument:"after",runValidators:true}
    )
    if(!user){
        return res.status(404).json({message:"user not found"})
    }
    return res.status(201).json({message:"post created",data:user.posts.at(-1)})
}

// PATCH /api/users/:id/posts/:postId   body: { content }
exports.updatePost=async(req,res)=>{
    const {id,postId}=req.params
    const {content}=req.body || {}
    if(!content){
        return res.status(400).json({message:"content is required"})
    }

    const user=await User.findOneAndUpdate(
        {_id:id,"posts._id":postId},
        {$set:{"posts.$.content":content}},
        {returnDocument:"after",runValidators:true}
    )
    if(!user){
        return res.status(404).json({message:"post not found"})
    }
    return res.status(200).json({message:"post updated",data:user.posts.id(postId)})
}

// DELETE /api/users/:id/posts/:postId
exports.deletePost=async(req,res)=>{
    const {id,postId}=req.params

    const user=await User.findOneAndUpdate(
        {_id:id,"posts._id":postId},
        {$pull:{posts:{_id:postId}}}
    )
    if(!user){
        return res.status(404).json({message:"post not found"})
    }
    return res.status(200).json({message:"post deleted"})
}
