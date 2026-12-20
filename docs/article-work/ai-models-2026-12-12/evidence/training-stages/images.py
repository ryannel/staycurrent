import torch, sys, time
from diffusers import StableDiffusionPipeline, UNet2DConditionModel, DDIMScheduler
torch.set_num_threads(4)
base='stable-diffusion-v1-5/stable-diffusion-v1-5'
pipe=StableDiffusionPipeline.from_pretrained(base,torch_dtype=torch.float32,safety_checker=None)
pipe.scheduler=DDIMScheduler.from_config(pipe.scheduler.config)
base_unet=pipe.unet
dpo_unet=UNet2DConditionModel.from_pretrained('mhdang/dpo-sd1.5-text2image-v1',subfolder='unet',torch_dtype=torch.float32)
prompts={'lighthouse':'a lighthouse on a rocky coast at sunset, photograph','coffee':'a cup of coffee on a wooden table by a window, photograph'}
seeds=[int(s) for s in sys.argv[1].split(',')]
for key in sys.argv[2].split(','):
  for seed in seeds:
    for name,u in [('base',base_unet),('dpo',dpo_unet)]:
        pipe.unet=u; t=time.time()
        g=torch.Generator().manual_seed(seed)
        im=pipe(prompts[key],num_inference_steps=30,guidance_scale=7.5,generator=g,height=512,width=512).images[0]
        im.save(f'img/{key}-{seed}-{name}.png'); print(key,seed,name,round(time.time()-t),flush=True)
