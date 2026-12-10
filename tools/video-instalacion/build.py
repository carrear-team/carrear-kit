import subprocess, sys, os
sys.path.insert(0,'.')
from scenes import ORDER, DUR
X=0.5
for lang in sys.argv[1:]:
    ins=[]; 
    for i,k in enumerate(ORDER):
        ins+=["-loop","1","-t",str(DUR[k]),"-i",f"frames/{lang}/{i:02d}_{k}.png"]
    fc=[]; prev="[0:v]"; off=0
    for i in range(1,len(ORDER)):
        off+=DUR[ORDER[i-1]]-X
        out=f"[v{i}]"
        fc.append(f"{prev}[{i}:v]xfade=transition=fade:duration={X}:offset={off:.2f}{out}"); prev=out
    total=sum(DUR.values())-X*(len(ORDER)-1)
    fc.append(f"{prev}format=yuv420p,fade=t=in:d=0.5,fade=t=out:st={total-0.8:.2f}:d=0.8[v]")
    fc.append(f"[{len(ORDER)}:a]volume={os.environ.get("VOL","-16dB")},afade=t=in:d=1,afade=t=out:st={total-3:.2f}:d=3[a]")
    cmd=["ffmpeg","-v","error","-y",*ins,"-i",os.environ.get("MUSICA","/mnt/user-data/uploads/CarrEar-video/musica.mp3"),"-filter_complex",";".join(fc),"-map","[v]","-map","[a]","-t",f"{total:.2f}","-r","25","-c:v","libx264","-preset","veryfast","-crf","26","-tune","stillimage","-c:a","aac","-b:a","96k","-movflags","+faststart",f"out/install-{lang}.mp4"]
    os.makedirs("out",exist_ok=True); subprocess.run(cmd,check=True)
    subprocess.run(["ffmpeg","-v","error","-y","-i",f"frames/{lang}/00_intro.png","-vf","scale=1280:-1","-q:v","4",f"out/install-{lang}-poster.jpg"],check=True)
    print(lang, total)
