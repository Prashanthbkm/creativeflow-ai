// Opt-in test. This creates one real image and may consume fal credits.
import {createFalClient} from "@fal-ai/client";
async function main(){
  if(process.env.ENABLE_IMAGE_GENERATION!=="true"||!process.env.FAL_KEY)throw new Error("Live image access is not enabled.");
  const fal=createFalClient({credentials:process.env.FAL_KEY});
  const result=await fal.subscribe("fal-ai/flux/schnell",{input:{prompt:"Product photograph of a blue ceramic mug, white background, soft studio light",image_size:"square_hd",num_images:1,num_inference_steps:4}});
  console.log(JSON.stringify({images:result.data.images},null,2));
}
main().catch(()=>{console.error("Image generation failed. Check the key, credits and expiry.");process.exitCode=1;});
