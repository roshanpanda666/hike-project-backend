// Repairs reference data in the database from MONGOURI (.env).
//
//   npm run repair             dry run: only reports what it would change
//   npm run repair -- --apply  writes the changes
//
// Fixes:
//   1. ids stored as strings in following / follower / hikes.hike / peoplecoming -> ObjectId
//   2. references to users or hikes that no longer exist -> removed
//   3. one-sided follows: A.following has B but B.follower lacks A (and the reverse) -> both sides set
//   4. bookings out of sync: each hike's peoplecoming is rebuilt from users' hikes lists (user.hikes is the source of truth)
// Also reports users without a password (made by the old /api/user/create; they cannot log in). Those are not changed.

// run with: node --env-file=.env scripts/repair-references.cjs   (npm run repair)
const mongoose=require("mongoose")

const APPLY=process.argv.includes("--apply")
const {ObjectId}=mongoose.Types

const toId=v=>{
    if(v instanceof ObjectId) return v
    if(typeof v==="string" && /^[a-f\d]{24}$/i.test(v)) return new ObjectId(v)
    return null
}
const uniqIds=ids=>[...new Map(ids.map(id=>[String(id),id])).values()]
// equal only if same ids in same order AND the stored ones are already ObjectIds
const sameIds=(a,b)=>a.length===b.length && a.every((x,i)=>b[i] instanceof ObjectId && String(x)===String(b[i]))

async function main(){
    await mongoose.connect(process.env.MONGOURI)
    const db=mongoose.connection.db
    const usersCol=db.collection("users"), hikesCol=db.collection("hikes")
    const users=await usersCol.find().toArray()
    const hikes=await hikesCol.find().toArray()
    const userIds=new Set(users.map(u=>String(u._id)))
    const hikeIds=new Set(hikes.map(h=>String(h._id)))
    const userName=Object.fromEntries(users.map(u=>[String(u._id),u.name]))
    const hikeName=Object.fromEntries(hikes.map(h=>[String(h._id),h.name]))
    const log=[]

    // 1 + 2: clean every reference list (convert strings, drop dangling and duplicate ids)
    const clean=(list,exists,what,owner)=>{
        const out=[]
        for(const raw of list || []){
            const id=toId(raw)
            if(!id){ log.push(`${owner}: drop invalid ${what} ${JSON.stringify(raw)}`); continue }
            if(!exists.has(String(id))){ log.push(`${owner}: drop ${what} ${id} (no longer exists)`); continue }
            if(typeof raw==="string") log.push(`${owner}: ${what} ${raw} string -> ObjectId`)
            out.push(id)
        }
        return uniqIds(out)
    }

    const U=new Map(), H=new Map()
    for(const u of users){
        const who=`user "${u.name}"`
        const entries=[]
        for(const e of u.hikes || []){
            const id=toId(e && e.hike)
            if(!id || !hikeIds.has(String(id))){ log.push(`${who}: drop hike entry ${JSON.stringify(e && e.hike)} (missing hike)`); continue }
            if(typeof e.hike==="string") log.push(`${who}: hikes.hike ${e.hike} string -> ObjectId`)
            if(entries.some(x=>String(x.hike)===String(id))){ log.push(`${who}: drop duplicate hike entry ${hikeName[id]}`); continue }
            entries.push({...e,hike:id})
        }
        U.set(String(u._id),{
            doc:u,
            following:clean(u.following,userIds,"following",who).filter(id=>String(id)!==String(u._id)),
            follower:clean(u.follower,userIds,"follower",who).filter(id=>String(id)!==String(u._id)),
            hikes:entries,
        })
    }
    for(const h of hikes){
        H.set(String(h._id),{doc:h,peoplecoming:clean(h.peoplecoming,userIds,"peoplecoming",`hike "${h.name}"`)})
    }

    // 3: follows must be two-sided
    const addTo=(list,id)=>{ if(!list.some(x=>String(x)===String(id))){ list.push(id); return true } return false }
    for(const [id,u] of U){
        for(const t of u.following){
            if(addTo(U.get(String(t)).follower,new ObjectId(id))) log.push(`follow: ${userName[id]} follows ${userName[t]}, add ${userName[id]} to ${userName[t]}.follower`)
        }
        for(const f of u.follower){
            if(addTo(U.get(String(f)).following,new ObjectId(id))) log.push(`follow: ${userName[f]} is a follower of ${userName[id]}, add ${userName[id]} to ${userName[f]}.following`)
        }
    }

    // 4: bookings: user.hikes is the source of truth (it holds booked/paid/completed),
    //    so each hike's peoplecoming is rebuilt from the users who have that hike
    for(const [hid,h] of H){
        const shouldCome=[...U].filter(([,u])=>u.hikes.some(e=>String(e.hike)===hid)).map(([uid])=>new ObjectId(uid))
        for(const uid of h.peoplecoming){
            if(!shouldCome.some(x=>String(x)===String(uid))) log.push(`booking: "${hikeName[hid]}" lists ${userName[uid]}, who has not booked it; remove from peoplecoming`)
        }
        for(const uid of shouldCome){
            if(!h.peoplecoming.some(x=>String(x)===String(uid))) log.push(`booking: ${userName[uid]} has "${hikeName[hid]}", add to its peoplecoming`)
        }
        // keep existing order, then append new ones
        h.peoplecoming=[...h.peoplecoming.filter(x=>shouldCome.some(y=>String(y)===String(x))),...shouldCome.filter(y=>!h.peoplecoming.some(x=>String(x)===String(y)))]
    }

    // collect writes
    const userOps=[], hikeOps=[]
    for(const [id,u] of U){
        const d=u.doc, set={}
        if(!sameIds(u.following,d.following || [])) set.following=u.following
        if(!sameIds(u.follower,d.follower || [])) set.follower=u.follower
        const oldHikes=(d.hikes || []).map(e=>e && e.hike)
        if(!sameIds(u.hikes.map(e=>e.hike),oldHikes)) set.hikes=u.hikes
        if(Object.keys(set).length) userOps.push({updateOne:{filter:{_id:d._id},update:{$set:set}}})
    }
    for(const [,h] of H){
        if(!sameIds(h.peoplecoming,h.doc.peoplecoming || [])) hikeOps.push({updateOne:{filter:{_id:h.doc._id},update:{$set:{peoplecoming:h.peoplecoming}}}})
    }

    const noPassword=users.filter(u=>!u.password).map(u=>u.name)

    console.log(log.length ? log.map(l=>"  - "+l).join("\n") : "  nothing to repair")
    console.log(`\n${userOps.length} user(s) and ${hikeOps.length} hike(s) to update.`)
    if(noPassword.length) console.log(`Not changed: ${noPassword.length} user(s) have no password and cannot log in: ${noPassword.join(", ")}`)

    if(!APPLY){
        console.log("\nDry run. Nothing was written. Re-run with --apply to write.")
    } else {
        // back up the fields about to change, so the repair can be undone by hand
        const fs=require("fs"), path=require("path")
        const dir=path.join(__dirname,"..","backups"); fs.mkdirSync(dir,{recursive:true})
        const file=path.join(dir,`repair-references-${new Date().toISOString().replace(/[:.]/g,"-")}.json`)
        const changedUsers=new Set(userOps.map(o=>String(o.updateOne.filter._id)))
        const changedHikes=new Set(hikeOps.map(o=>String(o.updateOne.filter._id)))
        fs.writeFileSync(file,JSON.stringify({
            users:users.filter(u=>changedUsers.has(String(u._id))).map(u=>({_id:u._id,following:u.following,follower:u.follower,hikes:u.hikes})),
            hikes:hikes.filter(h=>changedHikes.has(String(h._id))).map(h=>({_id:h._id,peoplecoming:h.peoplecoming})),
        },null,2))
        console.log(`Backup of the old values: ${file}`)

        if(userOps.length) await usersCol.bulkWrite(userOps)
        if(hikeOps.length) await hikesCol.bulkWrite(hikeOps)
        console.log("\nApplied.")
    }
    await mongoose.disconnect()
}

main().catch(err=>{ console.error(err); process.exit(1) })
