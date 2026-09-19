import Redis from "ioredis";
import { number } from "zod";


const REDIS_URL = process.env.REDIS_URL || "redis://localhost:6379";

let redis: Redis | null = null;

export const getRedis = (): Redis | null=>redis;

export const connectRedis = async(): Promise<Redis> =>{
    try {
        redis = new Redis(REDIS_URL, 
            {maxRetriesPerRequest: 3,
            retryStrategy(times: number){
                if(times > 10) return null;//stop retrying
                return Math.min(times * 200, 5000);//max 5s
            },
            lazyConnect: true,//lazy connect
            enableReadyCheck: true,//check if redis is ready before connecting
            connectTimeout: 5000,//timeout after 5s
            }
        );
        await redis.connect();
        console.log("Redis Connected ", REDIS_URL);

        redis.on("error", (err)=>{
            console.log("Redis Error ", err);
        });
        redis.on("reconnecting", (delay: number)=>{
            console.log(`Redis reconnecting in ${delay}ms...`);
        })
        redis.on("ready", ()=>{
            console.log("Redis ready to use...");
        })
        return redis;
    } catch (error) {
        console.log("Redis connect failed", error);
        redis =null;
        return null as unknown as Redis; //return a dummy so that app runs even without redis.
    }
}


export const disconnectRedis = async(): Promise<void> =>{
    if(redis){
        await redis.quit();
        redis = null;
        console.log("Redis disconnected");
    }
};

export const cacheGet = async(key: string):Promise<string | null> =>{
     if(!redis) return null;
     try {
        return await redis.get(key);
     } catch (error) {
        console.log("Cache get failed", error);
        return null;
     }
};

export const cacheSet = async(key: string, value: string, ttl: number):Promise<void> =>{
    if(!redis) return;
    try {
        await redis.set(key, value, "EX", ttl);//EX for expiry in seconds
    } catch (error) {
        console.log("Cache set failed", error);
    }
};

export const cacheDel = async(pattern: string): Promise<void> =>{
    if(!redis) return;
    try {
        const keys = await redis.keys(pattern);//pattern means key pattern eg:brainly:cache:*.
        if(keys.length >0){
            await redis.del(...keys);//spread operator to delete all keys
            console.log(`Deleted ${keys.length} keys matching pattern: ${pattern}`)
        }
    } catch (error) {
        console.log("Cache del failed", error);
    }
};