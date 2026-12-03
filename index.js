const express=require("express")
const connectdb=require("./connection")
const authrouter=require("./routes/auth")
const userrouter=require("./routes/users")
const hikerouter=require("./routes/hikes")
const errorHandler=require("./middleware/errorHandler")

const app=express()
const port=4000

app.use(express.json())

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
