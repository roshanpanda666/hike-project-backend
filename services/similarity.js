const mongoose=require("mongoose")
const User=require("../model/user")
const Hike=require("../model/hike")

// How much each signal adds to a candidate's score. Tune these freely.
const WEIGHTS={
    hikedTogether:5,   // per hike both users completed
    sharedHike:3,      // per hike both users have (booked, not completed together)
    sameAttribute:1,   // per matching location / difficulty / terrain word / hike type, from hikes NOT shared
    mutualFollow:2,    // per person this user follows who also follows the candidate
    sameExperience:1,  // same experience level
}

// ---------- normalisation ----------
// Hike fields are free text ("Moderate" vs "moderate", "Rocky / Forest" vs "Rocky/ice / Forest"),
// so values are compared lowercased and trimmed, and terrain is split into words on "/".

const norm=value=>String(value ?? "").trim().toLowerCase()
const terrainWords=value=>norm(value).split("/").map(s=>s.trim()).filter(Boolean)

// the same rules, as aggregation expressions
const normExpr=path=>({$toLower:{$trim:{input:{$convert:{input:path,to:"string",onError:"",onNull:""}}}}})
const terrainWordsExpr=path=>({$filter:{
    input:{$map:{input:{$split:[normExpr(path),"/"]},as:"w",in:{$trim:{input:"$$w"}}}},
    as:"w",
    cond:{$ne:["$$w",""]},
}})
const normalisedHikeFields={
    location:normExpr("$location"),
    difficulty:normExpr("$difficulty"),
    hiketype:normExpr("$hiketype"),
    terrain:terrainWordsExpr("$terrain"),
}

// Ids may be stored as ObjectId or (in older data) as strings. Match both forms.
const bothIdForms=ids=>[...ids,...ids.map(String)]
const toObjectIds=ids=>ids
    .filter(id=>mongoose.isValidObjectId(id))
    .map(id=>new mongoose.Types.ObjectId(String(id)))
// convert an array field of ids to ObjectIds inside a pipeline (bad values are dropped)
const objectIdsExpr=path=>({$filter:{
    input:{$map:{input:{$ifNull:[path,[]]},as:"x",in:{$convert:{input:"$$x",to:"objectId",onError:null,onNull:null}}}},
    as:"x",
    cond:{$ne:["$$x",null]},
}})

const lit=value=>({$literal:value}) // user input must never be read as a "$field" path

// ---------- main search ----------

/**
 * Ranks other users by how similar they are to userId.
 * Returns null if the user does not exist, else { basis, data, total }.
 * basis is "similar", or "popular" when nobody matches (new users with no hikes or follows).
 * Always excludes the user and everyone they already follow.
 */
async function findSimilarUsers(userId,{limit=10,page=1}={}){
    const user=await User.findById(userId).select("hikes following experience").lean()
    if(!user){
        return null
    }

    const following=toObjectIds(user.following || [])
    const exclude=bothIdForms([user._id,...following])

    // this user's hikes, normalised
    const myEntries=(user.hikes || []).filter(h=>h && h.hike && mongoose.isValidObjectId(h.hike))
    const myHikeIds=toObjectIds(myEntries.map(h=>h.hike))
    const myCompletedIds=toObjectIds(myEntries.filter(h=>h.completed).map(h=>h.hike))
    const myHikeDocs=await Hike.find({_id:{$in:myHikeIds}}).select("location difficulty terrain hiketype").lean()
    const existingHikeIds=myHikeDocs.map(h=>h._id) // ignore entries whose hike was deleted

    const myAttrs={
        location:[...new Set(myHikeDocs.map(h=>norm(h.location)).filter(Boolean))],
        difficulty:[...new Set(myHikeDocs.map(h=>norm(h.difficulty)).filter(Boolean))],
        hiketype:[...new Set(myHikeDocs.map(h=>norm(h.hiketype)).filter(Boolean))],
        terrain:[...new Set(myHikeDocs.flatMap(h=>terrainWords(h.terrain)))],
    }

    // hikes that look like this user's hikes, compared on normalised values
    const attrFilters=Object.keys(myAttrs).filter(a=>myAttrs[a].length).map(a=>({[a]:{$in:myAttrs[a]}}))
    const similarHikeIds=attrFilters.length
        ? (await Hike.aggregate([
            {$project:normalisedHikeFields},
            {$match:{$or:attrFilters}},
            {$project:{_id:1}},
        ])).map(h=>h._id)
        : []

    const candidateHikeIds=[...existingHikeIds,...similarHikeIds]
    const hasSignals=candidateHikeIds.length>0 || following.length>0

    const pipeline=[
        // 1. candidates: anyone with a shared or similar hike, or followed by someone this user follows
        {$match:{
            _id:{$nin:exclude},
            $or:[
                {"hikes.hike":{$in:bothIdForms(candidateHikeIds)}},
                {follower:{$in:bothIdForms(following)}},
            ],
        }},

        // 2. clean up the candidate's ids (old data may hold strings) and load their hikes, normalised
        {$addFields:{
            followerIds:objectIdsExpr("$follower"),
            hikeEntries:{$map:{input:{$ifNull:["$hikes",[]]},as:"h",in:{
                hike:{$convert:{input:"$$h.hike",to:"objectId",onError:null,onNull:null}},
                completed:{$eq:["$$h.completed",true]},
            }}},
        }},
        {$lookup:{
            from:Hike.collection.name,
            localField:"hikeEntries.hike",
            foreignField:"_id",
            as:"hikeDocs",
            pipeline:[{$project:normalisedHikeFields}],
        }},

        // 3. signals
        {$addFields:{
            sharedHikes:{$filter:{input:"$hikeEntries",as:"h",cond:{$in:["$$h.hike",lit(existingHikeIds)]}}},
            // attributes only count from hikes that are not shared, so a shared hike is not counted twice
            otherHikeDocs:{$filter:{input:"$hikeDocs",as:"d",cond:{$not:[{$in:["$$d._id",lit(existingHikeIds)]}]}}},
            mutualFollows:{$size:{$setIntersection:["$followerIds",lit(following)]}},
            sameExperience:{$eq:["$experience",lit(user.experience)]},
        }},
        {$addFields:{
            hikedTogether:{$size:{$filter:{
                input:"$sharedHikes",as:"h",
                cond:{$and:["$$h.completed",{$in:["$$h.hike",lit(myCompletedIds)]}]},
            }}},
            sameLocations:{$setIntersection:["$otherHikeDocs.location",lit(myAttrs.location)]},
            sameDifficulties:{$setIntersection:["$otherHikeDocs.difficulty",lit(myAttrs.difficulty)]},
            sameHikeTypes:{$setIntersection:["$otherHikeDocs.hiketype",lit(myAttrs.hiketype)]},
            sameTerrains:{$setIntersection:[
                {$reduce:{input:"$otherHikeDocs.terrain",initialValue:[],in:{$concatArrays:["$$value","$$this"]}}},
                lit(myAttrs.terrain),
            ]},
        }},

        // 4. score
        {$addFields:{score:{$add:[
            {$multiply:["$hikedTogether",WEIGHTS.hikedTogether]},
            {$multiply:[{$subtract:[{$size:"$sharedHikes"},"$hikedTogether"]},WEIGHTS.sharedHike]},
            {$multiply:[{$add:[
                {$size:"$sameLocations"},{$size:"$sameDifficulties"},
                {$size:"$sameTerrains"},{$size:"$sameHikeTypes"},
            ]},WEIGHTS.sameAttribute]},
            {$multiply:["$mutualFollows",WEIGHTS.mutualFollow]},
            {$cond:["$sameExperience",WEIGHTS.sameExperience,0]},
        ]}}},
        {$match:{score:{$gt:0}}},
        {$sort:{score:-1,_id:1}},
        paginate(limit,page,{
            _id:1,name:1,experience:1,avatar:1,score:1,
            reasons:{
                sharedHikes:{$size:"$sharedHikes"},
                hikedTogether:"$hikedTogether",
                sameLocations:"$sameLocations",
                sameDifficulties:"$sameDifficulties",
                sameTerrains:"$sameTerrains",
                sameHikeTypes:"$sameHikeTypes",
                mutualFollows:"$mutualFollows",
                sameExperience:"$sameExperience",
            },
        }),
    ]

    if(hasSignals){
        const [result]=await User.aggregate(pipeline)
        const total=result.total[0]?.n ?? 0
        if(total>0){
            return {basis:"similar",data:result.data,total}
        }
    }

    return findPopularUsers(user,exclude,{limit,page})
}

// ---------- fallback: popular hikers ----------
// Used when nobody is similar yet. Ranks by followers, then hikes, preferring the same experience level.
async function findPopularUsers(user,exclude,{limit,page}){
    const [result]=await User.aggregate([
        {$match:{_id:{$nin:exclude}}},
        {$addFields:{
            followers:{$size:{$ifNull:["$follower",[]]}},
            hikeCount:{$size:{$ifNull:["$hikes",[]]}},
            sameExperience:{$eq:["$experience",lit(user.experience)]},
        }},
        {$sort:{followers:-1,hikeCount:-1,sameExperience:-1,_id:1}},
        paginate(limit,page,{
            _id:1,name:1,experience:1,avatar:1,
            score:{$literal:0},
            reasons:{popular:{$literal:true},followers:"$followers",hikes:"$hikeCount",sameExperience:"$sameExperience"},
        }),
    ])
    return {basis:"popular",data:result.data,total:result.total[0]?.n ?? 0}
}

// one page of results + total count; only the given (public) fields
function paginate(limit,page,projection){
    return {$facet:{
        total:[{$count:"n"}],
        data:[{$skip:(page-1)*limit},{$limit:limit},{$project:projection}],
    }}
}

module.exports={findSimilarUsers,WEIGHTS}
