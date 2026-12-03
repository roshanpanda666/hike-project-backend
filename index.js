const express=require("express")
const connectdb=require("./connection")
const authrouter=require("./routes/auth")
const userrouter=require("./routes/users")
const hikerouter=require("./routes/hikes")
const errorHandler=require("./middleware/errorHandler")
const {UPLOAD_ROOT}=require("./middleware/upload")

const app=express()
const port=process.env.PORT || 4000

app.use(express.json())

// uploaded images: served as files only, never as pages
app.use("/uploads",express.static(UPLOAD_ROOT,{
    maxAge:"7d",
    immutable:true, // file names are random and never reused
    setHeaders:res=>{
        res.setHeader("X-Content-Type-Options","nosniff")
        res.setHeader("Content-Security-Policy","default-src 'none'")
    },
}))

app.use("/api/auth",authrouter)
app.use("/api/users",userrouter)
app.use("/api/hikes",hikerouter)

// unknown route
app.use((req,res)=>{
    res.status(404).json({message:`route not found: ${req.method} ${req.originalUrl}`})
})

// global error handler: must be registered last
app.use(errorHandler)

// start the server only after the database is connected
connectdb().then(()=>{
    console.log("connected to the database")
    app.listen(port,()=>{
        console.log(`server is running on ${port}`)
    })
}).catch((err)=>{
    console.log(err)
    process.exit(1)
})
