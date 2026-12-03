const express=require("express")
const connectdb=require("./connection")
const hikerouter=require("./routes/hike")
const userrouter=require("./routes/user")
const app=express()
const port=4000

app.use(express.json())

//connection

connectdb().then(()=>{
    console.log("connected to the database")
}).catch((err)=>{
    console.log(err)
})


app.use("/api/hike",hikerouter)
app.use("/api/user",userrouter)

// global error handler: errors passed to next(err) (e.g. from authcontroller.protect) come here
app.use((err,req,res,next)=>{
    console.error(err)
    return res.status(err.statusCode || 500).json({message:err.message || "server error"})
})


app.listen(port,()=>{
    console.log(`server is running on ${port}`)
})